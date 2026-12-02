// Reconocedor de gestos con MediaPipe (RF-20). El video no sale del dispositivo (RNF-11): los
// cuadros se analizan en un Web Worker del mismo teléfono, así la pantalla no se traba (RNF-02).
// Si el navegador no permite el Worker, o este no logra cargar MediaPipe, se analizan en el hilo
// principal como antes.

import { metrics } from '../../core/metrics';
import { enqueueMediaRequest } from '../mediaQueue';
import { createFrameGate } from './frameGate';
import { createWorkerClient, type WorkerClient } from './gestureProtocol';
import type { GestureFrame } from './interpretGestures';

/** Unos 20 fps. */
const FRAME_INTERVAL_MS = 50;
const FPS_REPORT_MS = 5000;

export type GestureErrorKind = 'camera' | 'model';

export interface GestureHandlers {
  onFrame(frame: GestureFrame, t: number): void;
  onFps?(fps: number): void;
  onError(kind: GestureErrorKind, detail: string): void;
}

export type GestureThread = 'worker' | 'main';

/**
 * True si se puede usar el Worker. `?gestos=hilo-principal` en la dirección fuerza el camino
 * anterior, para medir el antes y el después en el mismo teléfono y con la misma versión.
 */
export function workerSupported(): boolean {
  return (
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    typeof createImageBitmap === 'function' &&
    new URLSearchParams(location.search).get('gestos') !== 'hilo-principal'
  );
}

/** Percentil `p` (0 a 100) de una lista no vacía. */
function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]!;
}

interface Backend {
  /** True si puede recibir un cuadro ahora; si no, el cuadro se descarta. */
  idle(): boolean;
  process(t: number): void;
  close(): void;
}

/** Enciende la cámara y devuelve la función que la apaga. */
export function startGestures(handlers: GestureHandlers): () => void {
  let stopped = false;
  let stream: MediaStream | undefined;
  let backend: Backend | undefined;
  let thread: GestureThread = 'main';
  let frameHandle: number | undefined;
  let fpsTimer: number | undefined;
  /** Mientras el Worker carga MediaPipe: lo termina si se apaga la cámara antes. */
  let abortWorkerInit: (() => void) | undefined;
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;

  const hasVideoFrameCallback = 'requestVideoFrameCallback' in video;

  function scheduleFrame(): void {
    if (stopped) return;
    frameHandle = hasVideoFrameCallback
      ? video.requestVideoFrameCallback(onFrame)
      : requestAnimationFrame(onFrame);
  }

  // Con la cámara a 30 fps, «50 ms desde el último» deja pasar solo 15 fps: ver frameGate.
  const gate = createFrameGate(FRAME_INTERVAL_MS);
  let frames = 0;
  let latencies: number[] = [];

  function onFrame(): void {
    if (stopped || !backend) return;
    const now = performance.now();
    // Con el Worker ocupado el cuadro se descarta sin pasar por la compuerta, que solo cuenta
    // los cuadros que de verdad se analizan.
    if (video.readyState >= 2 && backend.idle() && gate.accept(now)) backend.process(now);
    scheduleFrame();
  }

  /** Resultado de un cuadro capturado en `t`. */
  function deliver(frame: GestureFrame, t: number): void {
    if (stopped) return;
    frames++;
    latencies.push(performance.now() - t);
    handlers.onFrame(frame, t);
  }

  function reportWindow(): void {
    handlers.onFps?.(frames / (FPS_REPORT_MS / 1000));
    // Una muestra por ventana: guardar cada cuadro escribiría el almacenamiento 20 veces por
    // segundo en el hilo principal.
    if (latencies.length > 0) {
      metrics.record('gesture.latency', percentile(latencies, 95), 'ms', {
        thread,
        frames: latencies.length,
      });
    }
    frames = 0;
    latencies = [];
  }

  /** Resuelve con el Worker listo, o con undefined si no se pudo usar. */
  function startWorker(): Promise<Backend | undefined> {
    return new Promise((resolve) => {
      let client: WorkerClient | undefined;
      let ready = false;
      abortWorkerInit = () => {
        client?.stop();
        resolve(undefined);
      };
      try {
        const worker = new Worker(new URL('./gestureWorker.ts', import.meta.url), {
          type: 'module',
        });
        client = createWorkerClient(worker, {
          onReady() {
            ready = true;
            resolve({
              idle: () => client!.idle(),
              process: (t) => void client!.send(() => createImageBitmap(video), t),
              close: () => client!.stop(),
            });
          },
          onResult: deliver,
          onError(detail) {
            client?.stop();
            if (!ready) resolve(undefined);
            else if (!stopped) {
              handlers.onError('model', detail);
              stop();
            }
          },
        });
      } catch {
        client?.stop();
        resolve(undefined);
      }
    });
  }

  async function startMainThread(): Promise<Backend> {
    const { createRecognizer, toGestureFrame } = await import('./mediapipe');
    const { recognizer } = await createRecognizer({ useModule: false });
    return {
      idle: () => true,
      process(t) {
        deliver(toGestureFrame(recognizer.recognizeForVideo(video, t)), t);
      },
      close: () => recognizer.close(),
    };
  }

  async function start(): Promise<void> {
    try {
      // Si se apagó mientras esperaba su turno, ni se abre la cámara (StrictMode monta dos veces).
      stream = await enqueueMediaRequest(async () =>
        stopped
          ? undefined
          : navigator.mediaDevices.getUserMedia({
              video: { facingMode: 'user', width: 640, height: 480 },
              audio: false,
            }),
      );
    } catch (error) {
      if (!stopped) handlers.onError('camera', String(error));
      return;
    }
    if (stopped || !stream) return stop();
    video.srcObject = stream;
    try {
      await video.play();
      let created = workerSupported() ? await startWorker() : undefined;
      abortWorkerInit = undefined;
      if (created) thread = 'worker';
      else if (!stopped) created = await startMainThread();
      backend = created;
    } catch (error) {
      if (!stopped) handlers.onError('model', String(error));
      return stop();
    }
    if (stopped) return stop();
    fpsTimer = window.setInterval(reportWindow, FPS_REPORT_MS);
    scheduleFrame();
  }

  function stop(): void {
    stopped = true;
    abortWorkerInit?.();
    abortWorkerInit = undefined;
    if (frameHandle !== undefined) {
      if (hasVideoFrameCallback) video.cancelVideoFrameCallback(frameHandle);
      else cancelAnimationFrame(frameHandle);
    }
    window.clearInterval(fpsTimer);
    for (const track of stream?.getTracks() ?? []) track.stop();
    video.srcObject = null;
    backend?.close();
    backend = undefined;
  }

  void start();
  return stop;
}
