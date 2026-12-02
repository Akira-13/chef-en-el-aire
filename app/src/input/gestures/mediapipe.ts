// MediaPipe GestureRecognizer: lo usan el Worker de gestos y, si el navegador no permite el
// Worker, el hilo principal. El video no sale del dispositivo (RNF-11).

import {
  FilesetResolver,
  GestureRecognizer,
  type GestureRecognizerResult,
} from '@mediapipe/tasks-vision';
import type { GestureFrame } from './interpretGestures';

const WASM_PATH = '/wasm';
const MODEL_PATH = '/models/gesture_recognizer.task';
const MIN_GESTURE_SCORE = 0.6;

export type Delegate = 'GPU' | 'CPU';

export interface RecognizerOptions {
  /**
   * Cargador del wasm como módulo ES: el único que funciona en un Worker de tipo módulo, donde no
   * existe `importScripts`. En el hilo principal se usa el cargador clásico.
   */
  useModule: boolean;
  /** Lienzo para el delegado GPU; en el Worker, un `OffscreenCanvas`. */
  canvas?: () => OffscreenCanvas;
}

/** Prueba con la GPU y, si falla, con la CPU. */
export async function createRecognizer({
  useModule,
  canvas,
}: RecognizerOptions): Promise<{ recognizer: GestureRecognizer; delegate: Delegate }> {
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH, useModule);
  const options = (delegate: Delegate) => ({
    baseOptions: { modelAssetPath: MODEL_PATH, delegate },
    runningMode: 'VIDEO' as const,
    numHands: 1,
    ...(delegate === 'GPU' && canvas && { canvas: canvas() }),
  });
  try {
    return {
      recognizer: await GestureRecognizer.createFromOptions(fileset, options('GPU')),
      delegate: 'GPU',
    };
  } catch {
    return {
      recognizer: await GestureRecognizer.createFromOptions(fileset, options('CPU')),
      delegate: 'CPU',
    };
  }
}

/** Lo único que usa `interpretGestures`: el gesto más probable y la posición de la muñeca. */
export function toGestureFrame(result: GestureRecognizerResult): GestureFrame {
  const top = result.gestures[0]?.[0];
  const wrist = result.landmarks[0]?.[0];
  return {
    category: top && top.score >= MIN_GESTURE_SCORE ? top.categoryName : null,
    wristX: wrist ? wrist.x : null,
    wristY: wrist ? wrist.y : null,
  };
}
