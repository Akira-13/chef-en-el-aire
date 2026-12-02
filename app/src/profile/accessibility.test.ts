import { describe, expect, it } from 'vitest';
import type { AccessibilityPrefs } from '@chef/shared';
import { generousDefaults, preferenceChange, toggleGesture, toggleInput } from './accessibility';

describe('canales de entrada', () => {
  it('se puede desactivar el táctil si quedan voz y gestos (CA-18.3)', () => {
    const next = toggleInput(
      { activeInputs: ['voz', 'gestos', 'tactil'], preferredInput: 'tactil' },
      'tactil',
    );
    expect(next.activeInputs).toEqual(['voz', 'gestos']);
    expect(next.preferredInput).toBe('voz');
  });

  it('nunca deja cero canales (RF-24)', () => {
    const prefs = { activeInputs: ['voz' as const], preferredInput: 'voz' as const };
    expect(toggleInput(prefs, 'voz')).toBe(prefs);
  });

  it('activar un canal respeta el orden voz, gestos, táctil', () => {
    const next = toggleInput({ activeInputs: ['tactil'], preferredInput: 'tactil' }, 'voz');
    expect(next).toEqual({ activeInputs: ['voz', 'tactil'], preferredInput: 'tactil' });
  });
});

describe('primera configuración', () => {
  it('parte de letra grande y volumen alto (CA-22.2)', () => {
    const prefs = { fontSize: 'normal', volume: undefined } as unknown as Parameters<
      typeof generousDefaults
    >[0];
    expect(generousDefaults(prefs)).toEqual({ fontSize: 'grande', volume: 1 });
    expect(generousDefaults({ ...prefs, fontSize: 'extragrande' }).fontSize).toBe('extragrande');
  });
});

describe('ajustes dichos por voz (RF-25)', () => {
  const prefs = {
    fontSize: 'normal',
    highContrast: false,
    verbosity: 'detallada',
    ttsEnabled: true,
    volume: 0.8,
  } as AccessibilityPrefs;

  it('«letra más grande» sube un nivel y en el máximo lo dice', () => {
    expect(preferenceChange(prefs, 'fontSize', 'up')).toEqual({
      patch: { fontSize: 'grande' },
      message: 'Letra grande.',
    });
    const max = preferenceChange({ ...prefs, fontSize: 'extragrande' }, 'fontSize', 'up');
    expect(max.patch).toBeUndefined();
    expect(max.message).toMatch(/tamaño más grande/);
    expect(preferenceChange(prefs, 'fontSize', 'down').message).toMatch(/más pequeño/);
  });

  it('activa el alto contraste y avisa si ya estaba', () => {
    expect(preferenceChange(prefs, 'contrast', 'high').patch).toEqual({ highContrast: true });
    const again = preferenceChange({ ...prefs, highContrast: true }, 'contrast', 'high');
    expect(again).toEqual({ message: 'El alto contraste ya está activado.' });
  });

  it('cambia la lectura y la voz', () => {
    expect(preferenceChange(prefs, 'verbosity', 'breve').patch).toEqual({ verbosity: 'breve' });
    expect(preferenceChange(prefs, 'speech', 'off').patch).toEqual({ ttsEnabled: false });
  });

  it('el volumen sube de a 10 % sin pasar del máximo', () => {
    expect(preferenceChange(prefs, 'volume', 'up')).toEqual({
      patch: { volume: 0.9 },
      message: 'Volumen al 90 %.',
    });
    expect(preferenceChange({ ...prefs, volume: 1 }, 'volume', 'up').patch).toBeUndefined();
    expect(preferenceChange({ ...prefs, volume: 0 }, 'volume', 'down').message).toMatch(/mínimo/);
  });

  it('un valor desconocido no cambia nada', () => {
    expect(preferenceChange(prefs, 'contrast', 'rosado').patch).toBeUndefined();
  });
});

describe('gestos activos (RF-23)', () => {
  it('activa la V de volver sin duplicar y en orden', () => {
    const next = toggleGesture(['victoria_volver', 'deslizar_siguiente'], 'victoria_volver', true);
    expect(next).toEqual(['deslizar_siguiente', 'victoria_volver']);
  });

  it('desactiva un gesto', () => {
    expect(
      toggleGesture(['deslizar_siguiente', 'victoria_volver'], 'victoria_volver', false),
    ).toEqual(['deslizar_siguiente']);
  });
});
