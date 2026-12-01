// Reparto de fotogramas de la cámara para llegar a ~20 fps (RNF-02, CA-37.1).

import { describe, expect, it } from 'vitest';
import { createFrameGate } from './frameGate';

/** Hora de llegada de los fotogramas de una cámara de `fps` durante `seconds`, con un poco de ruido. */
function arrivals(fps: number, seconds: number, jitterMs = 0): number[] {
  const step = 1000 / fps;
  const times: number[] = [];
  for (let i = 0; i < fps * seconds; i++) {
    const noise = jitterMs === 0 ? 0 : ((i * 7919) % (2 * jitterMs + 1)) - jitterMs;
    times.push(1000 + i * step + noise);
  }
  return times;
}

function processedPerSecond(times: number[], intervalMs: number, seconds: number): number {
  const gate = createFrameGate(intervalMs);
  return times.filter((t) => gate.accept(t)).length / seconds;
}

describe('reparto de fotogramas (RNF-02)', () => {
  it('con una cámara de 30 fps procesa unos 20 por segundo, no 15', () => {
    const fps = processedPerSecond(arrivals(30, 20), 50, 20);
    expect(fps).toBeGreaterThanOrEqual(19);
    expect(fps).toBeLessThanOrEqual(21);
  });

  it('con 30 fps y algo de ruido en los tiempos también pasa de 15', () => {
    expect(processedPerSecond(arrivals(30, 20, 3), 50, 20)).toBeGreaterThanOrEqual(18);
  });

  it('el método anterior se quedaba en 15 fps con la misma cámara', () => {
    let last = -Infinity;
    const old = arrivals(30, 20).filter((t) => {
      if (t - last < 50) return false;
      last = t;
      return true;
    });
    expect(old.length / 20).toBeLessThanOrEqual(15.1);
  });

  it('con una cámara de 15 fps procesa todos los fotogramas', () => {
    expect(processedPerSecond(arrivals(15, 20), 50, 20)).toBeGreaterThanOrEqual(14.5);
  });

  it('con una cámara de 60 fps no pasa de ~20 por segundo', () => {
    const fps = processedPerSecond(arrivals(60, 20), 50, 20);
    expect(fps).toBeGreaterThanOrEqual(19);
    expect(fps).toBeLessThanOrEqual(21);
  });

  it('el primer fotograma siempre se procesa', () => {
    expect(createFrameGate(50).accept(5000)).toBe(true);
  });

  it('tras una pausa larga no procesa una ráfaga de fotogramas seguidos', () => {
    const gate = createFrameGate(50);
    gate.accept(0);
    gate.accept(67);
    // La pestaña estuvo en segundo plano 10 segundos; vuelven los fotogramas a 30 fps.
    const after = Array.from({ length: 30 }, (_, i) => 10_000 + i * 33.3);
    const accepted = after.filter((t) => gate.accept(t)).length;
    expect(accepted).toBeLessThanOrEqual(22);
    expect(accepted).toBeGreaterThanOrEqual(17);
  });
});
