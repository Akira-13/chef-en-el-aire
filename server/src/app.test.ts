import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AssistantUnavailable, LLMProviderId, Recipe } from '@chef/shared';
import { createApp } from './app';
import { createCommunityStore } from './community/store';
import { SECURITY_HEADERS } from './securityHeaders';
import type { LLMProvider } from './llm/LLMProvider';

let server: Server;
let baseUrl: string;

// Proveedores que siempre fallan: la API se prueba sin red.
const failing = (id: LLMProviderId): LLMProvider => ({
  id,
  isConfigured: () => true,
  complete: async () => {
    throw new Error('caído');
  },
});

beforeAll(async () => {
  server = createApp({
    providers: { remoto: failing('remoto'), ollama: failing('ollama') },
    llmLog: () => {},
  }).listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

describe('API de recetas', () => {
  it('devuelve las 10 recetas ya convertidas', async () => {
    const res = await fetch(`${baseUrl}/api/recipes`);
    const recipes = (await res.json()) as Recipe[];
    expect(res.status).toBe(200);
    expect(recipes).toHaveLength(10);
    expect(recipes[0]?.steps[0]?.shortText).toBeTruthy();
  });

  it('responde 404 para una receta inexistente', async () => {
    const res = await fetch(`${baseUrl}/api/recipes/REC-999`);
    expect(res.status).toBe(404);
  });
});

describe('API del asistente', () => {
  it('responde "no disponible" si ningún proveedor contesta (RF-10, CA-08.3)', async () => {
    const res = await fetch(`${baseUrl}/api/assistant/adapt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipeId: 'REC-001',
        constraints: { allergies: [], dinerRestrictions: [], diet: 'omnivora' },
        pantry: [],
        skillLevel: 'novato',
      }),
    });
    const body = (await res.json()) as AssistantUnavailable;
    expect(res.status).toBe(503);
    expect(body.status).toBe('unavailable');
  });

  it('/ask y /explain responden "no disponible" si ningún proveedor contesta (RF-10, CA-35.2)', async () => {
    // El paso 2 de REC-001 no trae pista_listo, así que /explain necesita al modelo.
    const bodies = {
      ask: { recipeId: 'REC-001', stepNumber: 2, question: '¿Y ahora?', skillLevel: 'novato' },
      explain: { recipeId: 'REC-001', stepNumber: 2, skillLevel: 'novato' },
    };
    for (const [route, body] of Object.entries(bodies)) {
      const res = await fetch(`${baseUrl}/api/assistant/${route}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      expect(res.status).toBe(503);
      expect(((await res.json()) as AssistantUnavailable).status).toBe('unavailable');
    }
  });
});

describe('estado del servidor', () => {
  async function health(file: (dir: string) => string) {
    const dir = mkdtempSync(join(tmpdir(), 'chef-health-'));
    writeFileSync(join(dir, 'bloqueado'), '');
    const communityStore = createCommunityStore({ file: file(dir) });
    const app = createApp({ communityStore, llmLog: () => {} }).listen(0);
    await new Promise<void>((resolve) => app.once('listening', resolve));
    try {
      const url = `http://localhost:${(app.address() as AddressInfo).port}/api/health`;
      return (await (await fetch(url)).json()) as {
        status: string;
        llm: unknown;
        community: { writable: boolean };
      };
    } finally {
      app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  }

  it('informa que la Comunidad puede escribir su archivo', async () => {
    const body = await health((dir) => join(dir, 'community.json'));
    expect(body.status).toBe('ok');
    expect(body.llm).toBeTruthy();
    expect(body.community).toEqual({ writable: true });
  });

  it('informa que la Comunidad no puede escribir si el archivo es inaccesible', async () => {
    const body = await health((dir) => join(dir, 'bloqueado', 'community.json'));
    expect(body.community).toEqual({ writable: false });
  });
});

describe('cabeceras de seguridad', () => {
  it('/api/health las envía, sin HSTS porque el servidor local no usa HTTPS', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    const csp = res.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self' 'wasm-unsafe-eval'");
    expect(csp).toContain("worker-src 'self' blob:");
    expect(csp).toContain("media-src 'self' blob:");
    expect(csp).toContain("img-src 'self' data: blob:");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(res.headers.get('cross-origin-opener-policy')).toBe('same-origin');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(res.headers.get('permissions-policy')).toBe('camera=(self), microphone=(self)');
    expect(res.headers.has('strict-transport-security')).toBe(false);
  });

  it('también están en `/` con la PWA servida y en las respuestas de error', async () => {
    const dist = mkdtempSync(join(tmpdir(), 'chef-dist-'));
    writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Chef</title>');
    const app = createApp({ serveApp: true, appDist: dist, llmLog: () => {} }).listen(0);
    await new Promise<void>((resolve) => app.once('listening', resolve));
    try {
      const origin = `http://localhost:${(app.address() as AddressInfo).port}`;
      for (const path of ['/', '/ruta-de-la-pwa', '/api/no-existe']) {
        const res = await fetch(`${origin}${path}`);
        expect(res.headers.get('content-security-policy'), path).toContain(
          "frame-ancestors 'none'",
        );
        expect(res.headers.get('cross-origin-opener-policy'), path).toBe('same-origin');
        expect(res.headers.get('x-content-type-options'), path).toBe('nosniff');
        expect(res.headers.has('strict-transport-security'), path).toBe(false);
      }
      expect((await fetch(`${origin}/`)).status).toBe(200);
    } finally {
      app.close();
      rmSync(dist, { recursive: true, force: true });
    }
  });

  it('vercel.json envía las mismas cabeceras más HSTS (el servidor local no usa HTTPS)', () => {
    const config = JSON.parse(
      readFileSync(fileURLToPath(new URL('../../vercel.json', import.meta.url)), 'utf8'),
    ) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
    const rule = config.headers.find((h) => h.source === '/(.*)');
    const sent = Object.fromEntries(rule!.headers.map((h) => [h.key.toLowerCase(), h.value]));
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(sent[name.toLowerCase()], name).toBe(value);
    }
    expect(sent['strict-transport-security']).toMatch(/^max-age=\d+/);
  });
});
