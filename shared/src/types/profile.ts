// Perfil persistente del usuario (RF-28). Separa lo que el usuario declara (`explicit`)
// de lo que el sistema infiere con el uso (`learned`): lo explícito siempre tiene prioridad.
// Los valores de dominio se conservan como en datos/perfiles.json.

import type { Feeling } from '../commands';
import type { AllergenCategory } from './recipe';

export type SkillLevel = 'novato' | 'intermedio' | 'avanzado';
export type InputChannel = 'voz' | 'gestos' | 'tactil';
export type OutputChannel = 'visual' | 'audio';
export type GestureId =
  | 'deslizar_siguiente'
  | 'deslizar_anterior'
  | 'palma_abierta_pausar'
  | 'pulgar_arriba_confirmar'
  | 'mano_alzada_ayuda'
  | 'victoria_volver';
export type FontSize = 'normal' | 'grande' | 'extragrande';
export type Verbosity = 'breve' | 'detallada';
export type GestureSensitivity = 'normal' | 'alta_tolerancia';
export type CelebrationStyle = 'breve' | 'completa' | 'sonora' | 'solo_visual';

export interface DinerRestriction {
  /** Quién come el plato, por ejemplo "esposo". */
  diner: string;
  restriction: AllergenCategory;
  reason: string;
}

export interface ExplicitData {
  allergies: AllergenCategory[];
  allergySeverity?: string;
  dinerRestrictions: DinerRestriction[];
  diet: string;
}

export interface TimerAlertPrefs {
  sound: boolean;
  fullScreenVisual: boolean;
  flash?: boolean;
  persistUntilConfirmed?: boolean;
}

// Preferencias de accesibilidad (RF-25). Los campos opcionales pueden faltar en los perfiles
// de prueba; quien los consuma debe usar un valor por defecto razonable.
export interface AccessibilityPrefs {
  condition: string | null;
  preferredInput: InputChannel;
  activeInputs: InputChannel[];
  outputs: OutputChannel[];
  enabledGestures: GestureId[];
  gestureSensitivity: GestureSensitivity;
  gestureHoldMs: number;
  fontSize: FontSize;
  highContrast: boolean;
  ttsEnabled: boolean;
  verbosity: Verbosity;
  subtitles?: boolean;
  timerAlert: TimerAlertPrefs;
  screenReader?: boolean;
  gestureSoundConfirmation?: boolean;
  autoReadSteps?: boolean;
  requiresActivationGesture?: boolean;
  distinctTimerSounds?: boolean;
  voiceDisabled?: boolean;
  /** Volumen de 0 a 1. */
  volume?: number;
  /** Tiempo que la voz espera antes de dar un comando por terminado (CA-21.2). */
  voiceTimeoutMs?: number;
}

export interface AcceptedSubstitution {
  original: string;
  substitute: string;
}

/** Paso en el que el usuario tuvo dificultad (CA-24.3). */
export interface DifficultStep {
  recipeId: string;
  stepNumber: number;
}

/**
 * De dónde salió un dato aprendido, para mostrarlo en "lo que aprendí de ti" (CA-25.1).
 * `key` identifica el dato, por ejemplo "acceptedSubstitutions:leche evaporada".
 */
export interface LearnedOrigin {
  key: string;
  /** Tipo de evento que lo originó, por ejemplo "substitutionAccepted". */
  event: string;
  /** Fecha en formato AAAA-MM-DD. */
  date: string;
  /** Detalle legible del origen, por ejemplo "repetiste el paso 4 tres veces" (RF-42). */
  detail?: string;
}

export interface LearnedData {
  likes: string[];
  dislikes: string[];
  acceptedSubstitutions: AcceptedSubstitution[];
  skipsFullReading?: boolean;
  frequentQueries?: string[];
  frequentExplanations?: string[];
  /** Sustituciones que el usuario rechazó: no se vuelven a proponer primero (CA-24.2). */
  rejectedSubstitutions?: AcceptedSubstitution[];
  difficultSteps?: DifficultStep[];
  /** Recetas seguidas en las que saltó la lectura completa (CA-24.1). */
  readingSkipStreak?: string[];
  origins?: LearnedOrigin[];
}

/** Última emoción del usuario, declarada o inferida del uso (CA-24.3, RF-42). */
export interface DeclaredFeeling {
  feeling: Feeling;
  date: string;
  /** Si la persona la dijo o el sistema la infirió del uso (RF-42). Si falta, se declaró. */
  source?: 'declared' | 'inferred';
  /** Fecha y hora ISO, para saber si sigue vigente en la sesión (CA-33.2). */
  at?: string;
}

export interface EmotionalPrefs {
  assistantTone: string;
  celebration: CelebrationStyle;
  ambientMusic: string;
  lastFeeling?: DeclaredFeeling;
}

export interface CommunityPrefs {
  /** Alias público en la Comunidad; nunca el nombre real (RF-33). */
  alias: string;
}

export interface HistoryEntry {
  recipeId: string;
  /** Fecha en formato AAAA-MM-DD. */
  date: string;
  /** Valoración de 1 a 5. */
  rating?: number;
  /** Ids de ingredientes que se sustituyeron. */
  substitutions: string[];
}

export interface Profile {
  /** Identificador, por ejemplo "USR-002". */
  id: string;
  name: string;
  age: number;
  skillLevel: SkillLevel;
  explicit: ExplicitData;
  accessibility: AccessibilityPrefs;
  learned: LearnedData;
  emotional: EmotionalPrefs;
  pantry: string[];
  history: HistoryEntry[];
  rooms: string[];
  /** Datos de la Comunidad; falta hasta que la persona elige un alias. */
  community?: CommunityPrefs;
}
