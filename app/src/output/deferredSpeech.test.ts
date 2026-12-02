// El primer aviso tras recargar no puede sonar hasta que la persona toque la página: se guarda y
// se lee en la primera interacción, sin repetir los anteriores.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toProfile, type Profile, type RawProfileBook } from '@chef/shared';
import rawProfiles from '../../../datos/perfiles.json';
import { createOutputService } from './index';

describe('aviso que espera la primera interacción', () => {
  const base = (rawProfiles as unknown as RawProfileBook).perfiles.map(toProfile)[0] as Profile;
  let spoken: string[];
  let active: boolean;

  function service() {
    return createOutputService({
      getProfile: (): Profile => ({
        ...base,
        accessibility: { ...base.accessibility, ttsEnabled: true, outputs: ['visual', 'audio'] },
      }),
    });
  }

  beforeEach(() => {
    spoken = [];
    active = false;
    class FakeUtterance {
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      lang = '';
      voice: unknown = null;
      volume = 1;
      rate = 1;
      constructor(public text: string) {}
    }
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    vi.stubGlobal('speechSynthesis', {
      speaking: false,
      cancel: () => {},
      getVoices: () => [],
      addEventListener: () => {},
      speak: (u: FakeUtterance) => spoken.push(u.text),
    });
    vi.stubGlobal('navigator', {
      ...navigator,
      userActivation: {
        get hasBeenActive() {
          return active;
        },
      },
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('no suena sin interacción y lee solo el último aviso al primer toque', () => {
    const output = service();
    output.announce({ text: 'Primer diálogo', kind: 'info' });
    output.announce({ text: 'Segundo diálogo', kind: 'info' });
    expect(spoken).toEqual([]);

    // Un toque que el navegador aún no cuenta como activación no lee nada.
    window.dispatchEvent(new Event('click'));
    expect(spoken).toEqual([]);

    active = true;
    window.dispatchEvent(new Event('click'));
    expect(spoken).toEqual(['Segundo diálogo']);

    // Ya no queda nada pendiente.
    window.dispatchEvent(new Event('click'));
    expect(spoken).toEqual(['Segundo diálogo']);
  });

  it('con la página ya activa suena al momento y no deja nada guardado', () => {
    active = true;
    const output = service();
    output.announce({ text: 'Hola', kind: 'info' });
    expect(spoken).toEqual(['Hola']);
    window.dispatchEvent(new Event('click'));
    expect(spoken).toEqual(['Hola']);
  });
});
