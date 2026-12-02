import { describe, expect, it } from 'vitest';
import type { AccessibilityPrefs, CommandContext } from '@chef/shared';
import { ICON_NAMES } from '../ui/icons';
import { GESTURE_SCREENS, gestureFor, helpFor, helpSpeech, VOICE_SCREENS } from './help';

type Prefs = Parameters<typeof helpFor>[1];

const PREFS: Prefs = {
  activeInputs: ['voz', 'gestos', 'tactil'],
  voiceDisabled: false,
  enabledGestures: [
    'palma_abierta_pausar',
    'deslizar_siguiente',
    'deslizar_anterior',
    'pulgar_arriba_confirmar',
  ],
  requiresActivationGesture: false,
} satisfies Partial<AccessibilityPrefs>;

const COOKING: CommandContext = { screen: 'cooking', activeTimers: [], alertActive: false };

describe('ayuda contextual (RF-14, CA-12.3)', () => {
  it('en la bienvenida ofrece solo lo que vale en el paso en curso', () => {
    const at = (onboardingStep: CommandContext['onboardingStep']): string[] =>
      helpFor({ screen: 'onboarding', onboardingStep, activeTimers: [], alertActive: false }, PREFS)
        .voice;
    expect(at('name')).toContain('me llamo…');
    expect(at('name')).not.toContain('soy alérgico a… / ya puedo comer…');
    expect(at('diet')).toContain('soy alérgico a… / ya puedo comer…');
    expect(at('accessibility')).toContain('letra más grande / alto contraste…');
    expect(at('tour')).toContain('volver');
    expect(at('tour')).not.toContain('me llamo…');
  });

  it('incluye "inicia temporizador" solo si el paso tiene temporizador', () => {
    expect(helpFor(COOKING, PREFS).voice).not.toContain('inicia temporizador');
    expect(helpFor({ ...COOKING, stepHasTimer: true }, PREFS).voice).toContain(
      'inicia temporizador',
    );
  });

  it('con un temporizador activo ofrece consultarlo y detenerlo', () => {
    const voice = helpFor({ ...COOKING, activeTimers: ['arroz'] }, PREFS).voice;
    expect(voice).toContain('¿cuánto falta?');
    expect(voice).toContain('detén temporizador');
  });

  it('con una alerta, el pulgar arriba dice "listo"', () => {
    const help = helpFor({ ...COOKING, alertActive: true }, PREFS);
    expect(help.voice[0]).toBe('listo');
    expect(help.gestures.find((g) => g.icon === 'thumbs-up')?.does).toBe('listo');
  });

  it('solo muestra los gestos habilitados y si la persona usa gestos', () => {
    const rosa = { ...PREFS, enabledGestures: ['palma_abierta_pausar'] } satisfies Prefs;
    expect(helpFor(COOKING, rosa).gestures.map((g) => g.command)).toEqual(['pause']);
    const sinGestos = { ...PREFS, activeInputs: ['voz', 'tactil'] } satisfies Prefs;
    expect(helpFor({ ...COOKING, screen: 'home' }, sinGestos).gestures).toEqual([]);
  });

  it('en el Inicio y la Receta ofrece deslizar y confirmar, sin pausa', () => {
    for (const screen of ['home', 'recipe'] as const) {
      const commands = helpFor({ ...COOKING, screen }, PREFS).gestures.map((g) => g.command);
      expect(commands).toEqual(['next', 'previous', 'confirm']);
    }
  });

  it('sin voz no ofrece comandos de voz', () => {
    const javier = { ...PREFS, voiceDisabled: true } satisfies Prefs;
    expect(helpFor(COOKING, javier).voice).toEqual([]);
  });

  it('ofrece comandos de voz en Inicio y Receta, donde el micrófono ahora corre', () => {
    expect(helpFor({ ...COOKING, screen: 'home' }, PREFS).voice).toContain('busca…');
    expect(helpFor({ ...COOKING, screen: 'recipe' }, PREFS).voice).toContain('sustituye…');
  });

  it('micrófono y cámara corren en todas las pantallas, para manejar la app sin tocar', () => {
    const screens = [
      'home',
      'recipe',
      'cooking',
      'celebration',
      'profile',
      'onboarding',
      'community',
    ];
    expect([...VOICE_SCREENS].sort()).toEqual([...screens].sort());
    expect([...GESTURE_SCREENS].sort()).toEqual([...screens].sort());
  });

  it('avisa del gesto de activación si el perfil lo pide', () => {
    const carmen = { ...PREFS, requiresActivationGesture: true } satisfies Prefs;
    expect(helpFor(COOKING, carmen).gestureNote).toMatch(/índice/);
    expect(helpSpeech(helpFor(COOKING, carmen)).text).toMatch(/levanta el índice para/);
  });

  it('el texto breve solo nombra los comandos de voz', () => {
    const { text, short } = helpSpeech(helpFor(COOKING, PREFS));
    expect(short).toMatch(/^Puedes decir «chef» y luego: siguiente, anterior/);
    expect(text).toMatch(/Gestos: .*palma abierta sostenida para pausar/);
  });

  it('sugiere el gesto equivalente a un comando (CA-14.2)', () => {
    expect(gestureFor('next', COOKING, PREFS)?.icon).toBe('arrow-left');
    expect(gestureFor('repeat', COOKING, PREFS)).toBeUndefined();
  });

  it('en la Receta ofrece cambiar las porciones y publicar (CA-04.2, CA-27.1)', () => {
    const voice = helpFor({ ...COOKING, screen: 'recipe' }, PREFS).voice;
    expect(voice).toContain('para … porciones');
    expect(voice).toContain('publica / comparte');
    expect(voice).toContain('abre la comunidad');
  });
});

describe('íconos de los gestos de la ayuda (RF-14)', () => {
  it('cada gesto usa un nombre de ícono válido y ninguno es un emoji', () => {
    for (const screen of ['cooking', 'celebration', 'community'] as const) {
      for (const g of helpFor({ ...COOKING, screen }, PREFS).gestures) {
        expect(ICON_NAMES).toContain(g.icon);
      }
    }
  });
});

describe('ayuda de la Comunidad (CA-28.2)', () => {
  const COMMUNITY: CommandContext = { ...COOKING, screen: 'community' };

  it('ofrece cambiar de publicación, aplaudir, comentar y pedir ayuda por voz', () => {
    expect(helpFor(COMMUNITY, PREFS).voice).toEqual([
      'siguiente',
      'anterior',
      '¿dónde estoy?',
      'aplaude',
      'comenta…',
      'volver',
      'ir al inicio',
      'ayuda',
    ]);
  });

  it('deslizar cambia de publicación y el pulgar arriba (confirm) aplaude', () => {
    expect(
      helpFor(COMMUNITY, PREFS).gestures.map(({ icon, command, does }) => [icon, command, does]),
    ).toEqual([
      ['arrow-left', 'next', 'siguiente publicación'],
      ['arrow-right', 'previous', 'publicación anterior'],
      ['thumbs-up', 'confirm', 'aplaude'],
    ]);
  });
});

describe('ayuda con los comandos para manejar toda la app (manos libres)', () => {
  const WITH_BACK = {
    ...PREFS,
    enabledGestures: [...PREFS.enabledGestures, 'victoria_volver'],
  } satisfies Prefs;
  const at = (screen: CommandContext['screen']): CommandContext => ({ ...COOKING, screen });

  it('en el Inicio se abre una sugerencia, se va al perfil y se recorren las tarjetas', () => {
    const voice = helpFor(at('home'), PREFS).voice;
    expect(voice).toEqual(expect.arrayContaining(['abre…', 'abre mi perfil', 'siguiente']));
  });

  it('en la Receta se empieza a cocinar, se adapta y se vuelve', () => {
    const voice = helpFor(at('recipe'), PREFS).voice;
    expect(voice).toEqual(
      expect.arrayContaining([
        'empieza a cocinar',
        'adapta la receta',
        'cancelar',
        'volver',
        'ir al inicio',
      ]),
    );
  });

  it('en el Perfil y la Bienvenida se cambian nombre, alergias y accesibilidad', () => {
    for (const screen of ['profile', 'onboarding'] as const) {
      expect(helpFor(at(screen), PREFS).voice).toEqual(
        expect.arrayContaining([
          'me llamo…',
          'soy alérgico a… / ya puedo comer…',
          'letra más grande / alto contraste…',
        ]),
      );
    }
    expect(helpFor(at('profile'), PREFS).voice).toContain('mi alias es…');
  });

  it('en Inicio, Receta y Perfil deslizar mueve el foco y el pulgar elige', () => {
    expect(
      helpFor(at('recipe'), WITH_BACK).gestures.map(({ icon, command, does }) => [
        icon,
        command,
        does,
      ]),
    ).toEqual([
      ['arrow-left', 'next', 'siguiente opción'],
      ['arrow-right', 'previous', 'opción anterior'],
      ['thumbs-up', 'confirm', 'elegir la opción marcada'],
      ['chevron-left', 'back', 'volver'],
    ]);
  });

  it('la ✌️ se ofrece solo si está habilitada, y no en el Inicio ni en Cocina', () => {
    expect(gestureFor('back', at('profile'), WITH_BACK)?.icon).toBe('chevron-left');
    expect(gestureFor('back', at('profile'), PREFS)).toBeUndefined();
    expect(gestureFor('back', at('home'), WITH_BACK)).toBeUndefined();
    expect(gestureFor('back', COOKING, WITH_BACK)).toBeUndefined();
  });
});
