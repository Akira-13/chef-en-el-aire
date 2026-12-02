// Salida multimodal: regiones ARIA (RF-27), voz (RF-15), subtítulos (RF-26) y sonidos.
// core/services.ts crea el servicio al cargar: este módulo no debe importar core/services ni
// componentes que lo usen, o se forma un ciclo de imports.

import type { Announcement, OutputDeps, OutputService } from '../core/contracts';
import { canPlayAudio } from './activation';
import { playCue } from './sounds';
import { speak, speechRate, stopSpeaking, textFor, wantsAudio, wantsSubtitles } from './speech';
import { clear, showCaption, showFlash } from './store';

export { speechAt } from './speech';
export { clearHint, showGestureNotice, showHint } from './store';

type Politeness = 'polite' | 'assertive';

/** Tiempo de lectura de un subtítulo sin audio. */
function readingTimeMs(text: string): number {
  return 4000 + text.length * 60;
}

// Eventos que el navegador cuenta como la primera interacción: desde ahí deja sonar la voz.
const ACTIVATION_EVENTS = ['click', 'keydown', 'pointerup', 'touchend'] as const;

export function createOutputService(deps: OutputDeps): OutputService {
  // El último aviso que no pudo sonar porque la persona aún no había tocado la página (por
  // ejemplo, el primer diálogo tras recargar). Solo se guarda el último: los anteriores ya
  // quedaron viejos, igual que al navegar.
  let waiting: { text: string; volume: number; rate: number } | undefined;
  let listening = false;

  function replayWaiting(): void {
    if (!waiting || !canPlayAudio()) return;
    const { text, volume, rate } = waiting;
    waiting = undefined;
    for (const type of ACTIVATION_EVENTS) window.removeEventListener(type, replayWaiting, true);
    listening = false;
    speak(text, { volume, rate, interrupt: true });
  }

  function speakWhenActive(text: string, volume: number, rate: number): void {
    waiting = { text, volume, rate };
    if (listening || typeof window === 'undefined') return;
    listening = true;
    for (const type of ACTIVATION_EVENTS) window.addEventListener(type, replayWaiting, true);
  }

  const regions = new Map<Politeness, HTMLElement>();

  function region(politeness: Politeness): HTMLElement {
    let element = regions.get(politeness);
    if (!element) {
      element = document.createElement('div');
      element.setAttribute('aria-live', politeness);
      element.setAttribute('role', politeness === 'assertive' ? 'alert' : 'status');
      element.className = 'visually-hidden';
      document.body.append(element);
      regions.set(politeness, element);
    }
    return element;
  }

  // Un lector de pantalla solo anuncia los cambios de una región que ya existía: crearlas aquí,
  // al iniciar, evita que se pierdan los primeros avisos.
  if (typeof document !== 'undefined' && document.body) {
    region('polite');
    region('assertive');
  }

  function announceAria({ kind }: Announcement, text: string): void {
    const target = region(kind === 'alert' || kind === 'error' ? 'assertive' : 'polite');
    // Vaciar y volver a escribir hace que el lector repita aunque el texto sea el mismo.
    target.textContent = '';
    window.setTimeout(() => {
      target.textContent = text;
    }, 50);
  }

  return {
    announce(announcement: Announcement) {
      const prefs = deps.getProfile().accessibility;
      const text = textFor(announcement, prefs.verbosity);
      announceAria(announcement, text);

      const subtitles = wantsSubtitles(prefs);
      if (wantsAudio(prefs)) {
        let captionId: number | undefined;
        const volume = prefs.volume ?? 1;
        // Con una emoción reciente de nervios, confusión o cansancio se lee más despacio.
        const rate = speechRate(deps.getProfile().emotional.lastFeeling);
        // Sin interacción previa el navegador no deja sonar: se lee en cuanto la persona toque.
        if (!canPlayAudio()) speakWhenActive(text, volume, rate);
        else waiting = undefined;
        const spoken = speak(text, {
          volume,
          rate,
          // Un paso nuevo, o un aviso de navegación, corta la lectura del anterior.
          interrupt: announcement.kind === 'step' || announcement.interrupt === true,
          onStart: () => {
            if (subtitles) captionId = showCaption(text, null);
          },
          onEnd: () => clear('caption', captionId),
        });
        if (spoken) return;
      }
      if (subtitles) showCaption(text, readingTimeMs(text));
    },

    cue(kind) {
      const prefs = deps.getProfile().accessibility;
      showFlash(kind);
      if (prefs.outputs.includes('audio')) playCue(kind, prefs.volume ?? 1);
    },

    stop() {
      waiting = undefined;
      stopSpeaking();
      clear('caption');
    },
  };
}
