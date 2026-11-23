// Rastro de la mano para afinar los gestos: apagado por omisión y sin imágenes (RNF-11).

import { afterEach, describe, expect, it } from 'vitest';
import { setFrameTrace, traceBetween, traceFrame } from './frameTrace';

const frame = (wristX: number | null, category: string | null = 'None') => ({
  category,
  wristX,
  wristY: wristX === null ? null : 0.5,
});

afterEach(() => setFrameTrace(false));

describe('rastro de fotogramas', () => {
  it('apagado no guarda nada', () => {
    traceFrame(frame(0.4), 1000);
    setFrameTrace(true);
    expect(traceBetween(0, 5000, 0)).toEqual([]);
  });

  it('encendido guarda la muñeca y el gesto, con el tiempo desde el inicio del intento', () => {
    setFrameTrace(true);
    traceFrame(frame(0.41234, 'Open_Palm'), 1100);
    traceFrame(frame(null, null), 1150);
    expect(traceBetween(1000, 2000, 1000)).toEqual([
      [100, 0.412, 0.5, 'Open_Palm'],
      [150, null, null, null],
    ]);
  });

  it('devuelve solo el tramo pedido, con tiempos negativos antes del origen', () => {
    setFrameTrace(true);
    for (let t = 0; t <= 3000; t += 500) traceFrame(frame(0.5), t);
    expect(traceBetween(500, 2000, 1000).map((f) => f[0])).toEqual([-500, 0, 500, 1000]);
  });

  it('olvida lo que tiene más de 12 segundos', () => {
    setFrameTrace(true);
    traceFrame(frame(0.1), 0);
    traceFrame(frame(0.2), 20_000);
    expect(traceBetween(0, 30_000, 0)).toHaveLength(1);
  });

  it('al apagarlo borra lo guardado', () => {
    setFrameTrace(true);
    traceFrame(frame(0.4), 1000);
    setFrameTrace(false);
    setFrameTrace(true);
    expect(traceBetween(0, 5000, 0)).toEqual([]);
  });
});
