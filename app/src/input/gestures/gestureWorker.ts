// Web Worker de gestos (RNF-02): MediaPipe analiza los cuadros fuera del hilo principal, así la
// pantalla no se traba mientras la cámara está encendida. Es local: el video no sale del
// dispositivo (RNF-11). Ver el protocolo en gestureProtocol.ts.

import type { GestureRecognizer } from '@mediapipe/tasks-vision';
import type { MainToWorker, WorkerToMain } from './gestureProtocol';
import { createRecognizer, toGestureFrame } from './mediapipe';

interface WorkerScope {
  onmessage: ((event: MessageEvent<MainToWorker>) => void) | null;
  postMessage(message: WorkerToMain): void;
  import?: (url: string) => Promise<void>;
  ModuleFactory?: unknown;
}

const scope = self as unknown as WorkerScope;

// MediaPipe escribe sus mensajes informativos con console.error ("INFO: Created TensorFlow Lite
// XNNPACK delegate for CPU."), y Lighthouse los cuenta como errores. Solo esos pasan a info.
const consoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  if (typeof args[0] === 'string' && args[0].startsWith('INFO:')) console.info(...args);
  else consoleError(...args);
};

// MediaPipe carga el wasm con `importScripts`, que no existe en un Worker de tipo módulo, y en ese
// caso usa `self.import` si está definido. El cargador ES deja `ModuleFactory` en globalThis, pero
// MediaPipe lo borra al usarlo y un `import()` repetido no vuelve a ejecutar el módulo: si la GPU
// falla y se intenta con la CPU, no habría `ModuleFactory`. Por eso se toma del export cada vez.
// El `import()` va dentro de un `Function` para que el servidor de desarrollo de Vite no lo
// reescriba con `?import`: el wasm está en `public/` y Vite se niega a servirlo así.
const importModule = new Function('url', 'return import(url)') as (
  url: string,
) => Promise<{ default: unknown }>;
scope.import = async (url) => {
  const loader = await importModule(url);
  scope.ModuleFactory = loader.default;
};

let recognizer: GestureRecognizer | undefined;
let lastT = -Infinity;

scope.onmessage = ({ data }) => {
  if (data.type === 'init') void init();
  else onFrame(data.frame, data.t);
};

async function init(): Promise<void> {
  try {
    const created = await createRecognizer({
      useModule: true,
      canvas: () => new OffscreenCanvas(1, 1),
    });
    recognizer = created.recognizer;
    scope.postMessage({ type: 'ready', delegate: created.delegate });
  } catch (error) {
    scope.postMessage({ type: 'error', detail: String(error) });
  }
}

function onFrame(frame: ImageBitmap, t: number): void {
  let result: WorkerToMain = { type: 'result', t, frame: null };
  // El modo VIDEO exige marcas de tiempo crecientes.
  if (recognizer && t > lastT) {
    try {
      result = { type: 'result', t, frame: toGestureFrame(recognizer.recognizeForVideo(frame, t)) };
      lastT = t;
    } catch {
      // Se responde igual, con frame null, para liberar el lugar del cuadro.
    }
  }
  frame.close();
  scope.postMessage(result);
}
