// Comandos y gestos válidos según la pantalla y el perfil, para la ayuda contextual (RF-14,
// CA-12.3) y para sugerir el gesto equivalente cuando la voz falla (CA-14.2).

import {
  COMMAND_LABELS,
  type AccessibilityPrefs,
  type CommandContext,
  type CommandType,
  type GestureId,
  type ScreenId,
} from '@chef/shared';
import type { IconName } from '../ui/icons';

type HelpPrefs = Pick<
  AccessibilityPrefs,
  'activeInputs' | 'voiceDisabled' | 'enabledGestures' | 'requiresActivationGesture'
>;

export interface GestureHint {
  /** Ícono del gesto (se dibuja con `<Icon>`). */
  icon: IconName;
  /** Cómo se hace, por ejemplo "palma abierta sostenida". */
  how: string;
  /** Qué hace, con el nombre del comando. */
  does: string;
  command: CommandType;
}

export interface HelpContent {
  voice: string[];
  gestures: GestureHint[];
  /** Aviso previo a los gestos, por ejemplo el gesto de activación. */
  gestureNote?: string;
  touch: boolean;
}

// La cámara corre en todas las pantallas para que la app se maneje solo con gestos. En Inicio,
// Receta y Perfil deslizar mueve el foco entre los controles y el pulgar arriba activa el marcado
// (navegación por foco); en la Comunidad deslizar cambia de publicación y el pulgar arriba aplaude.
export const GESTURE_SCREENS: ScreenId[] = [
  'home',
  'recipe',
  'cooking',
  'celebration',
  'profile',
  'onboarding',
  'community',
];

// Pantallas con navegación por foco: deslizar o decir "siguiente" y "anterior" mueve el foco.
const FOCUS_SCREENS: ScreenId[] = ['home', 'recipe', 'profile', 'onboarding'];

// Pantallas donde corre el reconocimiento de voz. Es la única lista: `InputLayer` enciende el
// micrófono con ella y la ayuda contextual solo ofrece comandos de voz donde está encendido, para
// no prometer lo que no funciona.
export const VOICE_SCREENS: ScreenId[] = [
  'home',
  'recipe',
  'cooking',
  'celebration',
  'profile',
  'onboarding',
  'community',
];

// Alimenta la ayuda y la lista de comandos permitidos de la intención por LLM; no bloquea los
// comandos de las reglas locales: cada pantalla decide qué hace con lo que llega. `help` se agrega
// al final en `voiceCommands`.
const VOICE_BY_SCREEN: Record<ScreenId, CommandType[]> = {
  home: [
    'openRecipe',
    'search',
    'addPantry',
    'next',
    'previous',
    'confirm',
    'openProfile',
    'openCommunity',
    'ask',
  ],
  recipe: [
    'startCooking',
    'adapt',
    // "usar original" con el resultado de la adaptación a la vista.
    'cancel',
    'setServings',
    'substitute',
    'share',
    'next',
    'previous',
    'confirm',
    'back',
    'goHome',
    'ask',
    'whereAmI',
    'openCommunity',
  ],
  cooking: [
    'next',
    'previous',
    'repeat',
    'pause',
    'resume',
    'explain',
    'substitute',
    'ask',
    'skip',
    'whereAmI',
  ],
  celebration: ['rate', 'feeling', 'share', 'skip', 'goHome', 'openCommunity'],
  profile: [
    'setPreference',
    'setName',
    'allergy',
    'setAlias',
    'profileData',
    'forget',
    'next',
    'previous',
    'confirm',
    'back',
    'goHome',
    'whereAmI',
    'openCommunity',
  ],
  onboarding: [
    'next',
    'previous',
    'confirm',
    'resume',
    'cancel',
    'setName',
    'allergy',
    'setPreference',
  ],
  community: ['next', 'previous', 'whereAmI', 'applaud', 'comment', 'back', 'goHome'],
};

// Lo que vale en cada paso de la bienvenida: sin él, la ayuda mezclaría los comandos de todos.
const ONBOARDING_VOICE: Record<NonNullable<CommandContext['onboardingStep']>, CommandType[]> = {
  name: ['setName', 'confirm', 'next', 'previous'],
  diet: ['allergy', 'next', 'previous', 'confirm', 'resume'],
  accessibility: ['setPreference', 'next', 'previous', 'confirm'],
  tour: ['next', 'previous', 'confirm', 'resume', 'back'],
};

export function voiceAllowed(prefs: Pick<HelpPrefs, 'activeInputs' | 'voiceDisabled'>): boolean {
  return prefs.activeInputs.includes('voz') && !prefs.voiceDisabled;
}

/** True si la voz está activa y la pantalla la escucha. */
function voiceHere(screen: ScreenId, prefs: Pick<HelpPrefs, 'activeInputs' | 'voiceDisabled'>) {
  return voiceAllowed(prefs) && VOICE_SCREENS.includes(screen);
}

/** Comandos de voz que valen ahora, con los del contexto (temporizadores, alerta) y `help`. */
export function voiceCommands(ctx: CommandContext, prefs: HelpPrefs): CommandType[] {
  const commands = [
    ...((ctx.screen === 'onboarding' && ctx.onboardingStep
      ? ONBOARDING_VOICE[ctx.onboardingStep]
      : undefined) ?? VOICE_BY_SCREEN[ctx.screen]),
  ];
  if (ctx.screen === 'cooking') {
    if (ctx.alertActive) commands.unshift('dismissAlert');
    if (ctx.stepHasTimer) commands.push('startTimer');
    if (ctx.activeTimers.length > 0) commands.push('queryTimer', 'stopTimer');
    if (prefs.activeInputs.includes('gestos')) commands.push('lockGestures', 'cameraOff');
  }
  commands.push('help');
  return commands;
}

function gesture(
  id: GestureId,
  icon: IconName,
  how: string,
  command: CommandType,
  does = COMMAND_LABELS[command],
): { id: GestureId; hint: GestureHint } {
  return { id, hint: { icon, how, does, command } };
}

// ✌️ sostenida: volver a la pantalla anterior. No se ofrece en Cocina ni en la Bienvenida, donde
// `back` lo decide la pantalla. En `ui/icons` no hay ícono de la V: se usa la flecha de volver.
const BACK_GESTURE = gesture(
  'victoria_volver',
  'chevron-left',
  'dos dedos en V sostenidos',
  'back',
);

function screenGestures(ctx: CommandContext) {
  if (FOCUS_SCREENS.includes(ctx.screen)) {
    return [
      gesture(
        'deslizar_siguiente',
        'arrow-left',
        'desliza la mano hacia tu izquierda',
        'next',
        'siguiente opción',
      ),
      gesture(
        'deslizar_anterior',
        'arrow-right',
        'desliza la mano hacia tu derecha',
        'previous',
        'opción anterior',
      ),
      gesture(
        'pulgar_arriba_confirmar',
        'thumbs-up',
        'pulgar arriba',
        'confirm',
        'elegir la opción marcada',
      ),
      ...(ctx.screen === 'home' ? [] : [BACK_GESTURE]),
    ];
  }
  switch (ctx.screen) {
    case 'celebration':
      return [
        gesture('pulgar_arriba_confirmar', 'thumbs-up', 'pulgar arriba', 'rate', 'me gustó'),
        gesture('pulgar_arriba_confirmar', 'thumbs-down', 'pulgar abajo', 'rate', 'no me gustó'),
        BACK_GESTURE,
      ];
    case 'community':
      return [
        gesture(
          'deslizar_siguiente',
          'arrow-left',
          'desliza la mano hacia tu izquierda',
          'next',
          'siguiente publicación',
        ),
        gesture(
          'deslizar_anterior',
          'arrow-right',
          'desliza la mano hacia tu derecha',
          'previous',
          'publicación anterior',
        ),
        // El gesto emite `confirm` y la pantalla de la Comunidad lo trata como aplauso.
        gesture(
          'pulgar_arriba_confirmar',
          'thumbs-up',
          'pulgar arriba',
          'confirm',
          COMMAND_LABELS.applaud,
        ),
        BACK_GESTURE,
      ];
    default:
      return [
        gesture('deslizar_siguiente', 'arrow-left', 'desliza la mano hacia tu izquierda', 'next'),
        gesture('deslizar_anterior', 'arrow-right', 'desliza la mano hacia tu derecha', 'previous'),
        gesture('palma_abierta_pausar', 'hand', 'palma abierta sostenida', 'pause'),
        ctx.alertActive
          ? gesture('pulgar_arriba_confirmar', 'thumbs-up', 'pulgar arriba', 'dismissAlert')
          : gesture('pulgar_arriba_confirmar', 'thumbs-up', 'pulgar arriba', 'confirm'),
      ];
  }
}

function gestureHints(ctx: CommandContext, prefs: HelpPrefs): GestureHint[] {
  if (!prefs.activeInputs.includes('gestos') || !GESTURE_SCREENS.includes(ctx.screen)) return [];
  return screenGestures(ctx)
    .filter(({ id }) => prefs.enabledGestures.includes(id))
    .map(({ hint }) => hint);
}

export function helpFor(ctx: CommandContext, prefs: HelpPrefs): HelpContent {
  const gestures = gestureHints(ctx, prefs);
  return {
    voice: voiceHere(ctx.screen, prefs)
      ? voiceCommands(ctx, prefs).map((c) => COMMAND_LABELS[c])
      : [],
    gestures,
    gestureNote:
      gestures.length > 0 && prefs.requiresActivationGesture
        ? 'Primero levanta el índice para activar los gestos.'
        : undefined,
    touch: prefs.activeInputs.includes('tactil'),
  };
}

/** Texto para leer en voz alta; `short` solo nombra los comandos de voz. */
export function helpSpeech({ voice, gestures, gestureNote, touch }: HelpContent): {
  text: string;
  short: string;
} {
  const parts: string[] = [];
  if (voice.length > 0) parts.push(`Puedes decir «chef» y luego: ${voice.join(', ')}.`);
  if (gestures.length > 0) {
    if (gestureNote) parts.push(gestureNote);
    parts.push(`Gestos: ${gestures.map((g) => `${g.how} para ${g.does}`).join('; ')}.`);
  }
  if (touch || parts.length === 0) parts.push('También puedes tocar los botones de la pantalla.');
  return { text: parts.join(' '), short: parts[0]! };
}

/** Gesto que hace lo mismo que `command` en este contexto, si hay uno habilitado. */
export function gestureFor(
  command: CommandType,
  ctx: CommandContext,
  prefs: HelpPrefs,
): GestureHint | undefined {
  return gestureHints(ctx, prefs).find((hint) => hint.command === command);
}
