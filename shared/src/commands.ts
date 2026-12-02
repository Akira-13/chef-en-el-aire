// Vocabulario único de comandos. Voz, gestos, toque y teclado se traducen a estos mismos
// comandos antes de llegar a las pantallas, así toda acción esencial funciona por varios
// canales (RF-12, RF-24).

export type Channel = 'voice' | 'gesture' | 'touch' | 'keyboard';

export type Feeling = 'nervous' | 'tired' | 'confused' | 'happy';

/**
 * Preferencias de accesibilidad que se cambian por voz con `setPreference`. Valores que emite el
 * intérprete de voz: `fontSize` 'up' | 'down' (un tamaño más o menos), `contrast` 'high' | 'normal',
 * `verbosity` 'breve' | 'detallada', `speech` 'on' | 'off' (leer en voz alta) y `volume` 'up' | 'down'.
 */
export type PreferenceKey = 'fontSize' | 'contrast' | 'verbosity' | 'speech' | 'volume';

export type Command =
  | { type: 'next' }
  | { type: 'previous' }
  | { type: 'repeat' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'confirm' }
  | { type: 'cancel' }
  | { type: 'startTimer'; name?: string }
  | { type: 'stopTimer'; name?: string }
  | { type: 'queryTimer'; name?: string }
  | { type: 'dismissAlert' }
  | { type: 'explain' }
  | { type: 'help' }
  | { type: 'whereAmI' }
  | { type: 'substitute'; ingredient: string }
  | { type: 'ask'; question: string }
  | { type: 'search'; query: string }
  | { type: 'addPantry'; items: string[] }
  | { type: 'rate'; value: 'up' | 'down' }
  | { type: 'feeling'; feeling: Feeling }
  | { type: 'skip' }
  | { type: 'cameraOn' }
  | { type: 'cameraOff' }
  | { type: 'lockGestures'; seconds?: number }
  | { type: 'setServings'; servings: number } // "para 2 porciones" (CA-04.2)
  | { type: 'openCommunity' } // "abre la comunidad"
  | { type: 'share' } // "publica mi receta" / "comparte mi logro": según la pantalla
  | { type: 'applaud' } // "aplaude" (RF-36)
  | { type: 'comment'; text: string } // "comenta <texto>" (RF-36)
  | { type: 'goHome' } // "ir al inicio"
  | { type: 'openProfile' } // "abre mi perfil"
  | { type: 'back' } // "volver", gesto ✌️
  | { type: 'openRecipe'; name?: string; position?: number } // "abre el ají de gallina", "abre la segunda"
  | { type: 'startCooking' } // "empieza a cocinar"
  | { type: 'adapt' } // "adapta la receta"
  | { type: 'setName'; name: string } // "me llamo Rosa"
  | { type: 'allergy'; action: 'add' | 'remove'; allergen: string } // "soy alérgico al maní", "ya no evito el gluten"
  | { type: 'setPreference'; key: PreferenceKey; value: string } // "letra más grande", "alto contraste", "lectura breve"
  | { type: 'setAlias'; alias: string } // "mi alias es cocinera feliz"
  | { type: 'profileData'; action: 'export' | 'erase' } // "exporta mis datos", "borra mis datos" (RNF-11)
  | { type: 'forget'; item: string }; // "olvida que me gusta el picante" (CA-25.2)

export type CommandType = Command['type'];

export interface CommandEvent {
  command: Command;
  channel: Channel;
  /** Instante de emisión con performance.now(), para medir latencias (RNF-01, RNF-02). */
  at: number;
  /** Confianza del reconocimiento entre 0 y 1, si el canal la reporta. */
  confidence?: number;
  /** Frase reconocida, si el comando vino por voz. */
  transcript?: string;
}

// Nombre de cada comando tal como se muestra o se dice en la ayuda contextual (RF-14).
export const COMMAND_LABELS: Record<CommandType, string> = {
  next: 'siguiente',
  previous: 'anterior',
  repeat: 'repetir',
  pause: 'pausar',
  resume: 'continuar',
  confirm: 'confirmo',
  cancel: 'cancelar',
  startTimer: 'inicia temporizador',
  stopTimer: 'detén temporizador',
  queryTimer: '¿cuánto falta?',
  dismissAlert: 'listo',
  explain: 'explícame',
  help: 'ayuda',
  whereAmI: '¿dónde estoy?',
  substitute: 'sustituye…',
  ask: 'pregunta…',
  search: 'busca…',
  addPantry: 'tengo…',
  rate: 'me gustó / no me gustó',
  feeling: 'estoy…',
  skip: 'saltar',
  cameraOn: 'enciende la cámara',
  cameraOff: 'apaga la cámara',
  lockGestures: 'bloquea gestos',
  setServings: 'para … porciones',
  openCommunity: 'abre la comunidad',
  share: 'publica / comparte',
  applaud: 'aplaude',
  comment: 'comenta…',
  goHome: 'ir al inicio',
  openProfile: 'abre mi perfil',
  back: 'volver',
  openRecipe: 'abre…',
  startCooking: 'empieza a cocinar',
  adapt: 'adapta la receta',
  setName: 'me llamo…',
  allergy: 'soy alérgico a… / ya puedo comer…',
  setPreference: 'letra más grande / alto contraste…',
  setAlias: 'mi alias es…',
  profileData: 'exporta / borra mis datos',
  forget: 'olvida que…',
};

export type ScreenId =
  'home' | 'recipe' | 'cooking' | 'celebration' | 'profile' | 'onboarding' | 'community';

// Estado mínimo que necesita la ayuda contextual para saber qué comandos valen ahora.
export interface CommandContext {
  screen: ScreenId;
  recipeId?: string;
  stepNumber?: number;
  totalSteps?: number;
  stepHasTimer?: boolean;
  activeTimers: string[];
  alertActive: boolean;
  /** Nombres de las sugerencias del Inicio, en orden, para que la intención resuelva "la de pollo". */
  suggestions?: string[];
  /** Paso de la bienvenida en curso, para que la ayuda diga lo que vale en él. */
  onboardingStep?: 'name' | 'diet' | 'accessibility' | 'tour';
}
