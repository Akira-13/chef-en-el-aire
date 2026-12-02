// MediaPipe compila 14 MB de wasm en el hilo principal. Ahora que la cámara también corre en el
// Inicio, cargarlo al abrir la app sube el TBT del Inicio: se carga después del primer pintado y
// cuando el navegador queda libre. `timeoutMs` evita que un hilo siempre ocupado lo posponga sin fin.

/** Llama a `run` tras el primer pintado y en un momento libre; devuelve la función que lo cancela. */
export function whenIdleAfterPaint(run: () => void, timeoutMs = 2000): () => void {
  let cancelled = false;
  let frame: number | undefined;
  let idle: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const start = () => {
    if (!cancelled) run();
  };

  // Dos cuadros: el primero se pide antes de pintar; el segundo llega con la página ya pintada.
  frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      frame = undefined;
      if (typeof requestIdleCallback === 'function') {
        idle = requestIdleCallback(start, { timeout: timeoutMs });
      } else {
        timer = setTimeout(start, 200);
      }
    });
  });

  return () => {
    cancelled = true;
    if (frame !== undefined) cancelAnimationFrame(frame);
    if (idle !== undefined && typeof cancelIdleCallback === 'function') cancelIdleCallback(idle);
    clearTimeout(timer);
  };
}
