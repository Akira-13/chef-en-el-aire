import { describe, expect, it } from 'vitest';
import { ICON_NAMES } from '../ui/icons';
import { CUE_ICONS } from './cueIcons';

describe('íconos de los avisos visuales (RF-26)', () => {
  it('avanzar apunta a la derecha y retroceder a la izquierda', () => {
    expect(CUE_ICONS.next).toBe('arrow-right');
    expect(CUE_ICONS.previous).toBe('arrow-left');
  });

  it('pausar y continuar usan los símbolos de un reproductor', () => {
    expect(CUE_ICONS.pause).toBe('pause');
    expect(CUE_ICONS.resume).toBe('play');
  });

  it('repetir y escuchar tienen el suyo', () => {
    expect(CUE_ICONS.repeat).toBe('rotate-ccw');
    expect(CUE_ICONS.listening).toBe('mic');
  });

  it('cada aviso se distingue de los demás', () => {
    const icons = Object.values(CUE_ICONS);
    expect(new Set(icons).size).toBe(icons.length);
  });

  it('ningún aviso se queda sin un nombre de ícono válido', () => {
    for (const [kind, name] of Object.entries(CUE_ICONS)) {
      expect(ICON_NAMES, kind).toContain(name);
    }
  });
});
