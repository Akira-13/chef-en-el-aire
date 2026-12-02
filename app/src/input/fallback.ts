// Aviso de canal caído con sugerencia del canal alterno (RNF-15, CA-21.3, CA-35.1).

import { metrics } from '../core/metrics';
import { output } from '../core/services';
import { voiceAllowed } from './help';
import { isVoiceSupported } from './voice/recognizer';

export type FallbackReason =
  'unsupported' | 'no-synthesis' | 'not-allowed' | 'network' | 'offline' | 'camera' | 'model';

const MESSAGES: Record<FallbackReason, string> = {
  unsupported: 'Este navegador no reconoce la voz. Usa gestos o toca la pantalla.',
  'no-synthesis': 'Este navegador no puede leer en voz alta. Verás los mensajes en pantalla.',
  'not-allowed': 'No tengo permiso para usar el micrófono. Usa gestos o toca la pantalla.',
  network: 'La voz necesita internet. Mientras tanto, usa gestos o toca la pantalla.',
  offline: 'Sin internet la voz no funciona. Usa gestos o toca la pantalla.',
  camera: 'No puedo usar la cámara. Usa la voz o toca la pantalla.',
  model: 'No pude cargar los gestos. Usa la voz o toca la pantalla.',
};

/**
 * Avisa y registra cuánto tardó el aviso desde que el canal falló (RNF-15: ≤ 3 s). `failedAt` es el
 * instante de la falla (performance.now()); por omisión, ahora mismo, que es cuando se detecta.
 * No es el momento en que el canal empezó a funcionar ni en que se pidió el permiso: si el error
 * llega a los 5 minutos de uso, o la persona tarda en contestar la pregunta del navegador, ese
 * tiempo no es lo que tardó el aviso.
 */
export function reportFallback(reason: FallbackReason, failedAt = performance.now()): void {
  output.cue('error');
  output.announce({ text: MESSAGES[reason], kind: 'error' });
  metrics.record('channel.fallback', performance.now() - failedAt, 'ms', { reason });
}

/**
 * Al iniciar, avisa una vez si la persona usa la voz pero el navegador no reconoce voz o no
 * puede leer en voz alta. Devuelve false si avisó.
 */
export function reportVoiceSupportAtStart(prefs: Parameters<typeof voiceAllowed>[0]): boolean {
  if (!voiceAllowed(prefs)) return true;
  const reason: FallbackReason | undefined = !isVoiceSupported()
    ? 'unsupported'
    : !window.speechSynthesis
      ? 'no-synthesis'
      : undefined;
  if (!reason) return true;
  reportFallback(reason, performance.now());
  return false;
}
