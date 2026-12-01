import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommandContext, IntentRequest, IntentResponse } from '@chef/shared';
import { metrics } from '../../core/metrics';
import { allowedForIntent, createIntentResolver, type IntentDeps } from './intent';

const PREFS: Parameters<typeof allowedForIntent>[1] = {
  activeInputs: ['voz', 'gestos', 'tactil'],
  voiceDisabled: false,
  enabledGestures: [],
};

const at = (screen: CommandContext['screen'], extra: Partial<CommandContext> = {}) =>
  ({ screen, activeTimers: [], alertActive: false, ...extra }) satisfies CommandContext;

function setup(
  response: IntentResponse,
  {
    screen: initial = 'home',
    ...overrides
  }: Partial<IntentDeps> & { screen?: CommandContext['screen'] } = {},
) {
  let screen = initial;
  const intent = vi.fn(async (_req: IntentRequest) => response);
  const interpreting = vi.fn();
  const resolver = createIntentResolver({
    intent,
    online: () => true,
    interpreting,
    currentScreen: () => screen,
    ...overrides,
  });
  return {
    deps: { intent, interpreting },
    resolver,
    goTo: (s: CommandContext['screen']) => {
      screen = s;
    },
  };
}

beforeEach(() => metrics.clear());

describe('allowedForIntent', () => {
  it('nunca incluye confirm ni ask, aunque la pantalla los acepte por voz', () => {
    for (const screen of ['home', 'recipe', 'profile', 'onboarding'] as const) {
      const allowed = allowedForIntent(at(screen), PREFS);
      expect(allowed).not.toContain('confirm');
      expect(allowed).not.toContain('ask');
    }
    expect(allowedForIntent(at('home'), PREFS)).toContain('openProfile');
  });
});

describe('intención por LLM', () => {
  it('ok: devuelve el comando y avisa «Interpretando…» antes de esperar', async () => {
    const { resolver, deps } = setup({ status: 'ok', command: { type: 'openProfile' } });
    const outcome = await resolver.resolve('llévame a mi perfil', at('home'), PREFS);
    expect(outcome).toEqual({ kind: 'command', command: { type: 'openProfile' } });
    expect(deps.interpreting).toHaveBeenCalledOnce();
    const request = deps.intent.mock.calls[0]![0];
    expect(request).toMatchObject({ text: 'llévame a mi perfil', screen: 'home' });
    expect(request.allowed).not.toContain('confirm');
  });

  it('manda el paso y las sugerencias si el contexto los tiene', async () => {
    const { resolver, deps } = setup({ status: 'none' });
    await resolver.resolve('la de pollo', at('home', { suggestions: ['Arroz con pollo'] }), PREFS);
    expect(deps.intent.mock.calls[0]![0].suggestions).toEqual(['Arroz con pollo']);
    await resolver.resolve('qué sigue', at('cooking', { stepNumber: 3 }), PREFS);
    expect(deps.intent.mock.calls[1]![0].stepNumber).toBe(3);
  });

  it('un confirm que llegue del servidor nunca se publica (CA-06.2)', async () => {
    const { resolver } = setup(
      { status: 'ok', command: { type: 'confirm' } },
      { screen: 'recipe' },
    );
    expect(await resolver.resolve('dale nomás', at('recipe'), PREFS)).toEqual({
      kind: 'notUnderstood',
    });
  });

  it('un comando fuera de la lista de la pantalla se vuelve a filtrar en el cliente', async () => {
    const { resolver } = setup(
      { status: 'ok', command: { type: 'applaud' } },
      { screen: 'profile' },
    );
    expect(await resolver.resolve('bravo', at('profile'), PREFS)).toEqual({
      kind: 'notUnderstood',
    });
  });

  it('none o unavailable: pregunta libre en Cocina e Inicio, "No entendí" en las demás', async () => {
    for (const status of ['none', 'unavailable'] as const) {
      const { resolver, goTo } = setup({ status });
      expect(await resolver.resolve('x', at('home'), PREFS)).toEqual({ kind: 'ask' });
      goTo('cooking');
      expect(await resolver.resolve('x', at('cooking'), PREFS)).toEqual({ kind: 'ask' });
      goTo('profile');
      expect(await resolver.resolve('x', at('profile'), PREFS)).toEqual({ kind: 'notUnderstood' });
    }
  });

  it('sin conexión no llama al servidor ni dice «Interpretando…»', async () => {
    const { resolver, deps } = setup(
      { status: 'ok', command: { type: 'goHome' } },
      {
        online: () => false,
      },
    );
    expect(await resolver.resolve('x', at('home'), PREFS)).toEqual({ kind: 'ask' });
    expect(deps.intent).not.toHaveBeenCalled();
    expect(deps.interpreting).not.toHaveBeenCalled();
  });

  it('si llegó otra orden mientras esperaba, la respuesta se descarta', async () => {
    const { resolver } = setup({ status: 'ok', command: { type: 'openProfile' } });
    const pending = resolver.resolve('x', at('home'), PREFS);
    resolver.cancel();
    expect(await pending).toEqual({ kind: 'stale' });
  });

  it('si cambió la pantalla mientras esperaba, la respuesta se descarta', async () => {
    const { resolver, goTo } = setup({ status: 'ok', command: { type: 'openProfile' } });
    const pending = resolver.resolve('x', at('home'), PREFS);
    goTo('recipe');
    expect(await pending).toEqual({ kind: 'stale' });
  });

  it('registra la latencia en voice.intent', async () => {
    const { resolver } = setup({ status: 'none' });
    await resolver.resolve('x', at('home'), PREFS);
    const samples = metrics.samples().filter((s) => s.name === 'voice.intent');
    expect(samples).toHaveLength(1);
    expect(samples[0]!.meta).toMatchObject({ status: 'none', screen: 'home' });
  });
});
