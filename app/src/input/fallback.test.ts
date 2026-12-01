// El aviso de canal caído se mide desde la falla, no desde que el canal arrancó (RNF-15, CA-37.1),
// y al iniciar se avisa si el navegador no tiene reconocimiento ni lectura de voz (CA-21.3).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { metrics } from '../core/metrics';
import { reportFallback, reportVoiceSupportAtStart } from './fallback';

const output = vi.hoisted(() => ({ cue: vi.fn(), announce: vi.fn() }));
vi.mock('../core/services', () => ({ output }));

beforeEach(() => {
  metrics.clear();
  output.cue.mockClear();
  output.announce.mockClear();
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  metrics.clear();
});

const fallbackSamples = () => metrics.samples().filter((s) => s.name === 'channel.fallback');

describe('reportFallback (RNF-15)', () => {
  it('avisa con sonido y mensaje, y guarda el motivo', () => {
    reportFallback('network');
    expect(output.cue).toHaveBeenCalledWith('error');
    expect(output.announce).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'error', text: expect.stringContaining('internet') }),
    );
    expect(fallbackSamples()).toHaveLength(1);
    expect(fallbackSamples()[0]?.meta).toEqual({ reason: 'network' });
  });

  it('si el canal falla a los 5 minutos de uso, el aviso no tarda 5 minutos', () => {
    // El micrófono arrancó hace 5 minutos y recién ahora llega el error.
    vi.advanceTimersByTime(5 * 60 * 1000);
    reportFallback('network');
    expect(fallbackSamples()[0]!.value).toBeLessThan(3000);
  });

  it('con el instante de la falla, mide lo que tardó el aviso desde ahí', () => {
    const failedAt = performance.now();
    vi.advanceTimersByTime(1200);
    reportFallback('camera', failedAt);
    expect(fallbackSamples()[0]!.value).toBeCloseTo(1200, -1);
  });
});

const prefs = { activeInputs: ['voz', 'tactil'] as ('voz' | 'gestos' | 'tactil')[] };

function stubSpeech({ recognition, synthesis }: { recognition: boolean; synthesis: boolean }) {
  vi.stubGlobal('webkitSpeechRecognition', recognition ? class {} : undefined);
  vi.stubGlobal('SpeechRecognition', undefined);
  vi.stubGlobal('speechSynthesis', synthesis ? {} : undefined);
}

describe('aviso de voz no soportada al iniciar (CA-21.3, RNF-15)', () => {
  it('avisa que el navegador no reconoce la voz si no hay reconocimiento', () => {
    stubSpeech({ recognition: false, synthesis: true });
    expect(reportVoiceSupportAtStart(prefs)).toBe(false);
    expect(output.announce).toHaveBeenCalledWith(
      expect.objectContaining({
        text: 'Este navegador no reconoce la voz. Usa gestos o toca la pantalla.',
        kind: 'error',
      }),
    );
  });

  it('avisa que no puede leer en voz alta si falta la síntesis', () => {
    stubSpeech({ recognition: true, synthesis: false });
    expect(reportVoiceSupportAtStart(prefs)).toBe(false);
    expect(output.announce).toHaveBeenCalledWith(
      expect.objectContaining({ text: expect.stringContaining('leer en voz alta') }),
    );
  });

  it('no avisa si la voz funciona', () => {
    stubSpeech({ recognition: true, synthesis: true });
    expect(reportVoiceSupportAtStart(prefs)).toBe(true);
    expect(output.announce).not.toHaveBeenCalled();
  });

  it('no avisa si la persona no usa la voz', () => {
    stubSpeech({ recognition: false, synthesis: false });
    expect(reportVoiceSupportAtStart({ activeInputs: ['tactil'] })).toBe(true);
    expect(output.announce).not.toHaveBeenCalled();
  });
});
