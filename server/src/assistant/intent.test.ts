import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IntentRequest, IntentResponse, LLMProviderId } from '@chef/shared';
import { createApp } from '../app';
import type { LLMProvider } from '../llm/LLMProvider';

const servers: Server[] = [];

afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

async function start(providers: Partial<Record<LLMProviderId, LLMProvider>>): Promise<string> {
  const server = createApp({ providers, llmLog: () => {} }).listen(0);
  servers.push(server);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  return `http://localhost:${(server.address() as AddressInfo).port}`;
}

function fake(id: LLMProviderId, answer: unknown, calls: string[] = []): LLMProvider {
  return {
    id,
    isConfigured: () => true,
    complete: async (prompt) => {
      calls.push(prompt);
      return typeof answer === 'string' ? answer : JSON.stringify(answer);
    },
  };
}

const failing = (id: LLMProviderId): LLMProvider => ({
  id,
  isConfigured: () => true,
  complete: async () => {
    throw new Error('caído');
  },
});

async function intent(baseUrl: string, body: unknown) {
  const res = await fetch(`${baseUrl}/api/assistant/intent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as IntentResponse & { error?: string } };
}

const home: IntentRequest = {
  text: 'llévame a mi perfil',
  screen: 'home',
  allowed: ['openProfile', 'goHome', 'openRecipe', 'confirm'],
};

describe('POST /api/assistant/intent', () => {
  it('traduce "llévame a mi perfil" en home a openProfile (RF-24)', async () => {
    const baseUrl = await start({ remoto: fake('remoto', { comando: { type: 'openProfile' } }) });
    const { status, body } = await intent(baseUrl, home);
    expect(status).toBe(200);
    expect(body).toEqual({ status: 'ok', command: { type: 'openProfile' } });
  });

  it('traduce "quiero hacer el ají de gallina" a openRecipe con nombre (RF-24)', async () => {
    const baseUrl = await start({
      remoto: fake('remoto', {
        comando: { type: 'openRecipe', name: 'ají de gallina' },
      }),
    });
    const { body } = await intent(baseUrl, { ...home, text: 'quiero hacer el ají de gallina' });
    expect(body).toEqual({
      status: 'ok',
      command: { type: 'openRecipe', name: 'ají de gallina' },
    });
  });

  it('responde "none" si el comando no está en la lista permitida (CA-06.2)', async () => {
    const baseUrl = await start({ remoto: fake('remoto', { comando: { type: 'cameraOn' } }) });
    const { status, body } = await intent(baseUrl, home);
    expect(status).toBe(200);
    expect(body).toEqual({ status: 'none' });
  });

  it('nunca devuelve confirm, aunque esté permitido (CA-06.2)', async () => {
    const baseUrl = await start({ remoto: fake('remoto', { comando: { type: 'confirm' } }) });
    const { body } = await intent(baseUrl, { ...home, screen: 'recipe', text: 'sí, dale' });
    expect(body).toEqual({ status: 'none' });
  });

  it('responde "none" si el JSON del modelo está roto', async () => {
    const baseUrl = await start({ remoto: fake('remoto', '{"comando": {"type": "open') });
    const { body } = await intent(baseUrl, home);
    expect(body).toEqual({ status: 'none' });
  });

  it('responde "none" si el modelo dice que no hay comando', async () => {
    const baseUrl = await start({ remoto: fake('remoto', { comando: null }) });
    const { body } = await intent(baseUrl, { ...home, text: '¿cuánta sal lleva?' });
    expect(body).toEqual({ status: 'none' });
  });

  it('responde "unavailable" si los dos proveedores están caídos (RF-10)', async () => {
    const baseUrl = await start({ remoto: failing('remoto'), ollama: failing('ollama') });
    const { status, body } = await intent(baseUrl, home);
    expect(status).toBe(503);
    expect(body).toEqual({ status: 'unavailable' });
  });

  it('usa el alterno si el principal falla', async () => {
    const baseUrl = await start({
      remoto: failing('remoto'),
      ollama: fake('ollama', { comando: { type: 'goHome' } }),
    });
    const { body } = await intent(baseUrl, home);
    expect(body).toEqual({ status: 'ok', command: { type: 'goHome' } });
  });

  it('no llama al modelo si solo se permite confirm (CA-06.2)', async () => {
    const calls: string[] = [];
    const baseUrl = await start({ remoto: fake('remoto', { comando: null }, calls) });
    const { body } = await intent(baseUrl, { ...home, allowed: ['confirm'] });
    expect(body).toEqual({ status: 'none' });
    expect(calls).toHaveLength(0);
  });

  it('rechaza un pedido inválido con 400', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const baseUrl = await start({ remoto: fake('remoto', { comando: null }) });
    expect((await intent(baseUrl, { text: '', screen: 'home', allowed: [] })).status).toBe(400);
    expect((await intent(baseUrl, { ...home, allowed: ['borrarTodo'] })).status).toBe(400);
    expect((await intent(baseUrl, { ...home, screen: 'nada' })).status).toBe(400);
    warn.mockRestore();
  });

  it('con las sugerencias del Inicio resuelve "la de pollo" a openRecipe con posición (HU-01)', async () => {
    const calls: string[] = [];
    const baseUrl = await start({
      remoto: fake('remoto', { comando: { type: 'openRecipe', position: 2 } }, calls),
    });
    const { status, body } = await intent(baseUrl, {
      ...home,
      text: 'la de pollo',
      suggestions: ['Lomo saltado', 'Ají de gallina', 'Ocopa'],
    });
    expect(status).toBe(200);
    expect(body).toEqual({ status: 'ok', command: { type: 'openRecipe', position: 2 } });
    expect(calls[0]).toContain('2. Ají de gallina');
  });

  it('rechaza sugerencias que no son una lista corta de textos', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const baseUrl = await start({ remoto: fake('remoto', { comando: null }) });
    expect((await intent(baseUrl, { ...home, suggestions: 'pollo' })).status).toBe(400);
    expect((await intent(baseUrl, { ...home, suggestions: Array(6).fill('x') })).status).toBe(400);
    warn.mockRestore();
  });
});
