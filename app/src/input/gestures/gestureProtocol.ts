// Protocolo entre el hilo principal y el Worker de gestos (RNF-02). El hilo principal transfiere
// cada cuadro como ImageBitmap, sin copiarlo, y el Worker responde solo con lo que usa
// `interpretGestures`. Hay un solo cuadro en vuelo: si el Worker sigue ocupado, el cuadro nuevo ni
// se captura, así no se acumula cola ni retraso.

import type { GestureFrame } from './interpretGestures';
import type { Delegate } from './mediapipe';

export type MainToWorker = { type: 'init' } | { type: 'frame'; frame: ImageBitmap; t: number };

export type WorkerToMain =
  | { type: 'ready'; delegate: Delegate }
  | { type: 'error'; detail: string }
  /** `frame` es null si el Worker no pudo analizar el cuadro; igual libera el lugar. */
  | { type: 'result'; t: number; frame: GestureFrame | null };

/** Lo que se usa de `Worker`; en las pruebas, un doble. */
export interface WorkerLike {
  postMessage(message: MainToWorker, transfer?: Transferable[]): void;
  terminate(): void;
  onmessage: ((event: MessageEvent<WorkerToMain>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

export interface WorkerClientHandlers {
  onReady(delegate: Delegate): void;
  /** `t` es el instante en que se capturó el cuadro (performance.now()). */
  onResult(frame: GestureFrame, t: number): void;
  onError(detail: string): void;
}

export function createWorkerClient(worker: WorkerLike, handlers: WorkerClientHandlers) {
  let state: 'starting' | 'ready' | 'stopped' = 'starting';
  let inFlight = false;

  worker.onmessage = ({ data }) => {
    if (state === 'stopped') return;
    if (data.type === 'ready') {
      state = 'ready';
      handlers.onReady(data.delegate);
    } else if (data.type === 'error') {
      handlers.onError(data.detail);
    } else {
      inFlight = false;
      if (data.frame) handlers.onResult(data.frame, data.t);
    }
  };
  worker.onerror = (event) => {
    if (state !== 'stopped') handlers.onError(event.message || 'gesture worker error');
  };
  worker.postMessage({ type: 'init' });

  return {
    /** True si el Worker está listo y no tiene un cuadro en vuelo. */
    idle(): boolean {
      return state === 'ready' && !inFlight;
    },

    /**
     * Captura un cuadro y lo transfiere al Worker. El lugar se reserva antes de capturar, porque
     * la captura es asíncrona. Devuelve false si el cuadro se descartó.
     */
    async send(capture: () => Promise<ImageBitmap>, t: number): Promise<boolean> {
      if (state !== 'ready' || inFlight) return false;
      inFlight = true;
      let frame: ImageBitmap;
      try {
        frame = await capture();
      } catch {
        inFlight = false;
        return false;
      }
      // Se apagó mientras se capturaba: el cuadro no llega a ningún lado.
      if (state !== 'ready') {
        frame.close();
        return false;
      }
      worker.postMessage({ type: 'frame', frame, t }, [frame]);
      return true;
    },

    /** Termina el Worker aunque tenga un cuadro en vuelo; lo que responda después se ignora. */
    stop(): void {
      if (state === 'stopped') return;
      state = 'stopped';
      inFlight = false;
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
    },
  };
}

export type WorkerClient = ReturnType<typeof createWorkerClient>;
