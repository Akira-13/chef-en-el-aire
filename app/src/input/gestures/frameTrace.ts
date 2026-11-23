// Rastro de los últimos segundos de la mano para afinar los gestos con datos reales. Solo se
// guarda la posición de la muñeca y el nombre del gesto de cada fotograma: nada de imágenes ni
// video (RNF-11). Está apagado salvo en el modo prueba de gestos, que lo enciende y lo exporta.

import type { GestureFrame } from './interpretGestures';

/** [ms respecto al inicio del intento, x de la muñeca, y de la muñeca, gesto de MediaPipe]. */
export type TraceFrame = [number, number | null, number | null, string | null];

const KEEP_MS = 12_000;

let enabled = false;
let frames: { t: number; frame: GestureFrame }[] = [];

export function setFrameTrace(on: boolean): void {
  enabled = on;
  if (!on) frames = [];
}

/** Guarda el fotograma si el rastro está encendido; si no, no hace nada. */
export function traceFrame(frame: GestureFrame, t: number): void {
  if (!enabled) return;
  frames.push({ t, frame });
  const oldest = t - KEEP_MS;
  if (frames[0] && frames[0].t < oldest) frames = frames.filter((entry) => entry.t >= oldest);
}

const round = (value: number | null): number | null =>
  value === null ? null : Math.round(value * 1000) / 1000;

/** Fotogramas entre `from` y `to` (performance.now()), con el tiempo contado desde `origin`. */
export function traceBetween(from: number, to: number, origin: number): TraceFrame[] {
  return frames
    .filter((entry) => entry.t >= from && entry.t <= to)
    .map(({ t, frame }) => [
      Math.round(t - origin),
      round(frame.wristX),
      round(frame.wristY),
      frame.category,
    ]);
}
