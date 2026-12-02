import { describe, expect, it } from 'vitest';
import { defaultProfileName } from './name';

describe('nombre por defecto con gestos (RF-24)', () => {
  it('usa «Cocinero» si está libre', () => {
    expect(defaultProfileName([])).toBe('Cocinero');
  });

  it('no repite el nombre de otro perfil propio', () => {
    expect(defaultProfileName(['cocinero', 'Cocinero 2'])).toBe('Cocinero 3');
  });

  it('reutiliza el del perfil activo si la bienvenida se reinició', () => {
    expect(defaultProfileName([], 'Cocinero')).toBe('Cocinero');
  });
});
