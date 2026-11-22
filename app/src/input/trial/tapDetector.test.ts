// Acceso oculto al modo prueba: 5 toques seguidos en la esquina superior izquierda.

import { describe, expect, it } from 'vitest';
import { createTapDetector } from './tapDetector';

describe('detector de toques del facilitador', () => {
  it('se activa al quinto toque en la esquina dentro de 3 segundos', () => {
    const detector = createTapDetector();
    const results = [0, 500, 1000, 1500, 2000].map((at) => detector.register(10, 10, at));
    expect(results).toEqual([false, false, false, false, true]);
  });

  it('con cuatro toques no se activa', () => {
    const detector = createTapDetector();
    expect([0, 300, 600, 900].some((at) => detector.register(10, 10, at))).toBe(false);
  });

  it('si pasan más de 3 segundos entre el primero y el último, no cuenta', () => {
    const detector = createTapDetector();
    const results = [0, 1000, 2000, 3000, 3500].map((at) => detector.register(10, 10, at));
    expect(results.at(-1)).toBe(false);
  });

  it('un toque fuera de la esquina corta la secuencia', () => {
    const detector = createTapDetector();
    detector.register(10, 10, 0);
    detector.register(10, 10, 100);
    detector.register(200, 300, 200);
    const results = [300, 400, 500].map((at) => detector.register(10, 10, at));
    expect(results).toEqual([false, false, false]);
  });

  it('el límite de la esquina es de 64 px', () => {
    const detector = createTapDetector();
    const inside = [0, 1, 2, 3, 4].map((at) => detector.register(64, 64, at));
    expect(inside.at(-1)).toBe(true);
    const outside = [10, 11, 12, 13, 14].map((at) => detector.register(65, 10, at));
    expect(outside.some(Boolean)).toBe(false);
  });

  it('después de activarse empieza de nuevo', () => {
    const detector = createTapDetector();
    for (let at = 0; at < 5; at++) detector.register(5, 5, at);
    expect(detector.register(5, 5, 10)).toBe(false);
  });
});
