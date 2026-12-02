// Reglas de los ajustes de accesibilidad que no dependen de la interfaz (RF-24, CA-18.3): canales,
// valores iniciales, ajustes dichos por voz y gestos activos.

import type {
  AccessibilityPrefs,
  FontSize,
  GestureId,
  InputChannel,
  PreferenceKey,
} from '@chef/shared';

export const INPUT_CHANNELS: InputChannel[] = ['voz', 'gestos', 'tactil'];

type InputPrefs = Pick<AccessibilityPrefs, 'activeInputs' | 'preferredInput'>;

/**
 * Activa o desactiva un canal de entrada. Nunca deja cero canales y mantiene el preferido
 * entre los activos: se puede quitar el táctil si quedan voz y gestos.
 */
export function toggleInput(prefs: InputPrefs, channel: InputChannel): InputPrefs {
  const active = prefs.activeInputs.includes(channel)
    ? prefs.activeInputs.filter((c) => c !== channel)
    : INPUT_CHANNELS.filter((c) => c === channel || prefs.activeInputs.includes(c));
  if (active.length === 0) return prefs;
  const preferredInput = active.includes(prefs.preferredInput) ? prefs.preferredInput : active[0]!;
  return { activeInputs: active, preferredInput };
}

export const GENEROUS_VOLUME = 1;

/**
 * Valores por defecto generosos para la primera configuración (CA-22.2): letra al menos
 * grande y volumen alto. No reduce nada que el usuario ya haya agrandado.
 */
export function generousDefaults(
  prefs: AccessibilityPrefs,
): Pick<AccessibilityPrefs, 'fontSize' | 'volume'> {
  return {
    fontSize: prefs.fontSize === 'normal' ? 'grande' : prefs.fontSize,
    volume: Math.max(prefs.volume ?? 0, GENEROUS_VOLUME),
  };
}

/** Volumen que se usa cuando el perfil no trae uno. */
export const DEFAULT_VOLUME = 0.8;
const VOLUME_STEP = 0.1;

const FONT_ORDER: FontSize[] = ['normal', 'grande', 'extragrande'];
const FONT_NAMES: Record<FontSize, string> = {
  normal: 'normal',
  grande: 'grande',
  extragrande: 'muy grande',
};

/** Resultado de un ajuste dicho por voz: qué cambia y qué se le dice a la persona. */
export interface PreferenceChange {
  /** Falta si no hay nada que cambiar (ya estaba así, llegó al límite o no se entendió). */
  patch?: Partial<AccessibilityPrefs>;
  message: string;
}

const percent = (volume: number) => `${Math.round(volume * 100)} %`;

/**
 * Traduce un `setPreference` («letra más grande», «alto contraste», «lectura breve») al mismo
 * cambio que harían los controles táctiles (RF-25, RF-24). Nunca pasa de los límites: en el
 * máximo o el mínimo lo dice en vez de quedarse callado.
 */
export function preferenceChange(
  prefs: AccessibilityPrefs,
  key: PreferenceKey,
  value: string,
): PreferenceChange {
  switch (key) {
    case 'fontSize': {
      const step = value === 'up' ? 1 : value === 'down' ? -1 : 0;
      if (step === 0) break;
      const index = FONT_ORDER.indexOf(prefs.fontSize);
      const next = FONT_ORDER[index + step];
      if (!next) {
        return {
          message:
            step > 0
              ? 'La letra ya está en el tamaño más grande.'
              : 'La letra ya está en el tamaño más pequeño.',
        };
      }
      return { patch: { fontSize: next }, message: `Letra ${FONT_NAMES[next]}.` };
    }
    case 'contrast': {
      if (value !== 'high' && value !== 'normal') break;
      const highContrast = value === 'high';
      if (prefs.highContrast === highContrast) {
        return {
          message: highContrast
            ? 'El alto contraste ya está activado.'
            : 'El contraste ya es normal.',
        };
      }
      return {
        patch: { highContrast },
        message: highContrast ? 'Alto contraste activado.' : 'Contraste normal.',
      };
    }
    case 'verbosity': {
      if (value !== 'breve' && value !== 'detallada') break;
      if (prefs.verbosity === value) return { message: `La lectura ya es ${value}.` };
      return { patch: { verbosity: value }, message: `Lectura ${value}.` };
    }
    case 'speech': {
      if (value !== 'on' && value !== 'off') break;
      const ttsEnabled = value === 'on';
      if (prefs.ttsEnabled === ttsEnabled) {
        return {
          message: ttsEnabled
            ? 'Ya estoy leyendo en voz alta.'
            : 'La lectura en voz alta ya está apagada.',
        };
      }
      return {
        patch: { ttsEnabled },
        message: ttsEnabled
          ? 'Vuelvo a leer en voz alta.'
          : 'Dejo de leer en voz alta. Los textos siguen en pantalla.',
      };
    }
    case 'volume': {
      const step = value === 'up' ? VOLUME_STEP : value === 'down' ? -VOLUME_STEP : 0;
      if (step === 0) break;
      const current = prefs.volume ?? DEFAULT_VOLUME;
      // Se redondea a décimas para no acumular errores de coma flotante.
      const volume = Math.round(Math.min(1, Math.max(0, current + step)) * 10) / 10;
      if (volume === current) {
        return {
          message: step > 0 ? 'El volumen ya está al máximo.' : 'El volumen ya está al mínimo.',
        };
      }
      return { patch: { volume }, message: `Volumen al ${percent(volume)}.` };
    }
  }
  return { message: 'No entendí qué ajuste cambiar.' };
}

/** Gestos que se pueden activar o desactivar uno por uno (RF-23), en el orden en que se muestran. */
export const GESTURE_IDS: GestureId[] = [
  'deslizar_siguiente',
  'deslizar_anterior',
  'pulgar_arriba_confirmar',
  'palma_abierta_pausar',
  'mano_alzada_ayuda',
  'victoria_volver',
];

export const GESTURE_LABELS: Record<GestureId, string> = {
  deslizar_siguiente: 'Deslizar para avanzar',
  deslizar_anterior: 'Deslizar para retroceder',
  pulgar_arriba_confirmar: 'Pulgar arriba para confirmar',
  palma_abierta_pausar: 'Palma abierta para pausar',
  mano_alzada_ayuda: 'Mano alzada para pedir ayuda',
  victoria_volver: 'Dos dedos en V para volver',
};

/** Activa o desactiva un gesto sin duplicarlo y conservando el orden de `GESTURE_IDS`. */
export function toggleGesture(
  enabled: readonly GestureId[],
  id: GestureId,
  on: boolean,
): GestureId[] {
  const next = on ? [...enabled, id] : enabled.filter((g) => g !== id);
  return GESTURE_IDS.filter((g) => next.includes(g));
}
