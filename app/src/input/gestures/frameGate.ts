// Reparte los fotogramas de la cámara para procesar unos 20 por segundo (RNF-02).
//
// Medir «han pasado 50 ms desde el último procesado» falla con una cámara de 30 fps: llegan cada
// ~33 ms, el siguiente no alcanza los 50 ms y se pierde, así que solo se procesa uno de cada dos
// (15 fps como máximo). Aquí cada fotograma tiene una hora a la que le toca, y un fotograma tardío
// no atrasa a los siguientes.

export interface FrameGate {
  /** True si el fotograma que llega en `now` (ms) debe procesarse. */
  accept(now: number): boolean;
}

export function createFrameGate(intervalMs: number, toleranceMs = 4): FrameGate {
  let due = -Infinity;
  return {
    accept(now) {
      if (now < due - toleranceMs) return false;
      // La próxima hora se cuenta desde la anterior, no desde `now`. Si ya se atrasó más de medio
      // intervalo (la cámara se frenó o se pausó la pestaña), se acerca a `now` para no procesar
      // una ráfaga de fotogramas seguidos.
      due = Number.isFinite(due)
        ? Math.max(due + intervalMs, now - intervalMs / 2)
        : now + intervalMs;
      return true;
    },
  };
}
