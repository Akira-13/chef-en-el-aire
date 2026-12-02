// Intérprete de voz (RF-18, CA-13.1). Lo que no es un comando se trata como una pregunta.

import type { Command, Feeling } from '@chef/shared';
import { normalizeSpeech } from './normalize';

/** `original` es la frase tal como se dijo, con tildes y mayúsculas. */
type Rule = [RegExp, (match: RegExpMatchArray, original: string) => Command];

// Nombre opcional de un temporizador: "de X", "del X" o "de la X".
const TIMER_NAME = '(?: (?:del|de la|de los|de las|de)? ?(.+))?';

function timerName(match: RegExpMatchArray): { name?: string } {
  const name = match[1]?.trim();
  return name ? { name } : {};
}

// Verbos con que se pide iniciar o detener un temporizador ("desactiva temporizador cebolla").
const START_TIMER = 'inicia|iniciar|empieza|empezar|comienza|arranca|activa|activar|prende|pon';
const STOP_TIMER =
  'deten|detener|para|parar|desactiva|desactivar|apaga|apagar|quita|quitar|cancela|cancelar|elimina|eliminar|borra|borrar';

const FEELINGS: Record<string, Feeling> = {
  nervios: 'nervous',
  cansad: 'tired',
  confundid: 'confused',
  feliz: 'happy',
  content: 'happy',
};

// Porciones que se pueden pedir por voz, en cifra o en palabra (CA-04.2).
const NUMBER_WORDS: Record<string, number> = {
  un: 1,
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
};
const SERVINGS = `(1[0-2]|[1-9]|${Object.keys(NUMBER_WORDS).join('|')})`;

/** Texto de "comenta que me salió rica" sin "comenta" ni el "que" inicial, con sus tildes. */
function commentText(original: string): string {
  const text = original
    .trim()
    .replace(/^comenta(?:r|rio)?\b[\s:,]*/i, '')
    .replace(/^que\s+/i, '')
    .trim();
  return text || original.trim();
}

/**
 * Lo que sigue a `prefix` en la frase original, con sus tildes y mayúsculas y sin los signos del
 * final; si no calza (la frase traía algo raro), `fallback`, que sale de la frase normalizada.
 */
function tail(original: string, prefix: RegExp, fallback: string): string {
  const trimmed = original.trim();
  const rest = trimmed
    .replace(prefix, '')
    .replace(/[\s.,;:!?¡¿]+$/, '')
    .trim();
  return rest && rest !== trimmed ? rest : fallback;
}

// Partículas que van en minúscula dentro de un nombre ("Rosa de la Cruz").
const NAME_PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'y']);

/** "rosa maría" → "Rosa María": el reconocedor suele entregar los nombres en minúsculas. */
function capitalizeName(text: string): string {
  return text
    .split(/\s+/)
    .map((word, i) =>
      i > 0 && NAME_PARTICLES.has(word.toLowerCase())
        ? word.toLowerCase()
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ');
}

// "abre la segunda", "quiero hacer la primera": posición de la sugerencia en el Inicio (HU-01).
const ORDINALS: Record<string, number> = {
  primera: 1,
  primer: 1,
  primero: 1,
  '1': 1,
  segunda: 2,
  segundo: 2,
  '2': 2,
  tercera: 3,
  tercer: 3,
  tercero: 3,
  '3': 3,
};
const ORDINAL = `(${Object.keys(ORDINALS).join('|')})`;
const OPEN_BY_POSITION =
  'abre|abrir|elige|elijo|escoge|escojo|quiero|quiero hacer|quiero ver|quiero cocinar|quiero preparar|vamos a hacer|vamos con|dame|muestrame';
// "abre el ají de gallina": va al final de las reglas, porque "abre" también abre la Comunidad,
// el perfil o una sugerencia por posición.
const OPEN_BY_NAME =
  'abre|abrir|quiero hacer|quiero cocinar|quiero preparar|vamos a hacer|vamos a cocinar|vamos a preparar|cocinemos|preparemos|hagamos';
const ARTICLE = '(?:el |la |los |las |al |a la |a los |a las |a )?';

/** Separa "arroz, huevos y cebolla" en ["arroz", "huevos", "cebolla"]. */
function splitList(text: string): string[] {
  return text
    .replace(/ (?:y|e)$/, '')
    .split(/,| y | e /)
    .map((item) => item.trim())
    .filter(Boolean);
}

// Las reglas más específicas van primero.
const RULES: Rule[] = [
  [/^(?:siguiente|adelante)(?: paso)?$/, () => ({ type: 'next' })],
  [/^(?:anterior|atras)(?: paso)?$/, () => ({ type: 'previous' })],
  [/^(?:repite|repetir|repitelo)(?: el paso)?$/, () => ({ type: 'repeat' })],
  [/^(?:pausa|pausar)$/, () => ({ type: 'pause' })],
  [/^(?:continua|continuar|sigue|seguir)$/, () => ({ type: 'resume' })],
  [
    new RegExp(`^(?:${START_TIMER}) (?:el )?temporizador${TIMER_NAME}$`),
    (m) => ({ type: 'startTimer', ...timerName(m) }),
  ],
  [
    new RegExp(`^(?:${STOP_TIMER}) (?:el )?temporizador${TIMER_NAME}$`),
    (m) => ({ type: 'stopTimer', ...timerName(m) }),
  ],
  [
    new RegExp(`^cuanto (?:falta|le falta|tiempo falta)${TIMER_NAME}$`),
    (m) => ({ type: 'queryTimer', ...timerName(m) }),
  ],
  [/^(?:explicame|explica)(?: el paso)?$/, () => ({ type: 'explain' })],
  [/^ayuda$/, () => ({ type: 'help' })],
  [/^donde estoy$/, () => ({ type: 'whereAmI' })],
  [/^(?:confirmo|confirmar|confirma)$/, () => ({ type: 'confirm' })],
  [/^(?:cancela|cancelar)$/, () => ({ type: 'cancel' })],
  // Con el resultado de la adaptación a la vista, descarta la adaptada (`AdaptationPanel`). "Usar
  // adaptada" no emite `confirm`: con el bloqueo por alérgeno lo desbloquearía sin «confirmo».
  [
    /^(?:usar|usa|uso|quiero|prefiero|me quedo con|quedarme con) (?:la )?(?:receta )?original$/,
    () => ({ type: 'cancel' }),
  ],
  [/^listo$/, () => ({ type: 'dismissAlert' })],
  [/^(?:apaga|deten|para|silencia|quita) (?:la )?alarma$/, () => ({ type: 'dismissAlert' })],
  [/^(?:saltar|salta|saltalo)(?: el paso)?$/, () => ({ type: 'skip' })],
  [
    /^(?:sustituye|sustituir|reemplaza|cambia) (?:el |la |los |las )?(.+)$/,
    (m) => ({
      type: 'substitute',
      ingredient: m[1]!,
    }),
  ],
  [/^(?:apaga|desactiva) (?:la )?camara$/, () => ({ type: 'cameraOff' })],
  // "abre la cámara" también, para que no se tome como abrir una receta llamada "cámara".
  [/^(?:enciende|prende|activa|abre) (?:la )?camara$/, () => ({ type: 'cameraOn' })],
  [
    /^bloquea (?:los )?gestos(?: (?:por|durante) (\d+) segundos)?$/,
    (m) => (m[1] ? { type: 'lockGestures', seconds: Number(m[1]) } : { type: 'lockGestures' }),
  ],
  [/^no me (?:gusto|encanto)$/, () => ({ type: 'rate', value: 'down' })],
  [/^me (?:gusto|encanto)$/, () => ({ type: 'rate', value: 'up' })],
  [
    /^(?:estoy|me siento) (?:muy |un poco )?(nervios|cansad|confundid|feliz|content)[oa]?s?$/,
    (m) => ({
      type: 'feeling',
      feeling: FEELINGS[m[1]!]!,
    }),
  ],
  [
    /^(?:busca|buscar|busco) (?:recetas? (?:de|con) )?(.+)$/,
    (m) => ({ type: 'search', query: m[1]! }),
  ],
  // Alergias (RF-28). Antes de "tengo …", que si no tomaría "tengo alergia al maní" como despensa.
  // "ya no evito" va antes de "evito". El alérgeno queda normalizado: la pantalla lo busca en el
  // catálogo de alérgenos, que también compara sin tildes.
  [
    new RegExp(
      `^(?:ya puedo comer|ya no evito|ya no soy (?:alergic[oa]|intolerante)|ya no tengo (?:alergia|intolerancia)) ${ARTICLE}(.+)$`,
    ),
    (m) => ({ type: 'allergy', action: 'remove', allergen: m[1]! }),
  ],
  [
    new RegExp(
      `^(?:soy (?:alergic[oa]|intolerante)|tengo (?:alergia|intolerancia)|no puedo comer|no como|evito) ${ARTICLE}(.+)$`,
    ),
    (m) => ({ type: 'allergy', action: 'add', allergen: m[1]! }),
  ],
  [/^tengo (.+)$/, (m) => ({ type: 'addPantry', items: splitList(m[1]!) })],
  // Porciones y Comunidad (CA-04.2, RF-33 a RF-37). Van antes de tomar la frase como pregunta.
  [
    new RegExp(`^para ${SERVINGS} porcion(?:es)?$`),
    (m) => ({ type: 'setServings', servings: NUMBER_WORDS[m[1]!] ?? Number(m[1]) }),
  ],
  [/^(?:abre|abrir|ir a|ve a|vamos a) la comunidad$/, () => ({ type: 'openCommunity' })],
  [/^(?:publica|publicar|comparte|compartir) mi (?:receta|logro)$/, () => ({ type: 'share' })],
  [/^(?:publicalo|compartelo)$/, () => ({ type: 'share' })],
  [/^(?:aplaude|aplaudir|aplauso)$/, () => ({ type: 'applaud' })],
  [/^comenta(?:r|rio)? .+$/, (_m, original) => ({ type: 'comment', text: commentText(original) })],

  // Navegación. "siguiente" y "anterior" (y "atrás") siguen siendo `next` y `previous`. "volver"
  // es `back` en todas las pantallas; en Cocina la pantalla decide qué hace con él.
  [
    /^(?:(?:ir|ve|vamos|volver|vuelve|regresa|regresar|llevame) (?:al |a la )?)?(?:inicio|pantalla (?:principal|de inicio))$/,
    () => ({ type: 'goHome' }),
  ],
  [
    /^(?:(?:abre|abrir|ir a|ve a|vamos a|llevame a|muestrame) )?(?:mi |el |los |la )?(?:perfil|ajustes|configuracion)$/,
    () => ({ type: 'openProfile' }),
  ],
  [
    /^(?:volver|vuelve|vuelvete|regresa|regresar|regresemos|ir atras|vuelve atras|regresa atras)$/,
    () => ({ type: 'back' }),
  ],

  // Recetas.
  [
    new RegExp(
      `^(?:(?:${OPEN_BY_POSITION}) (?:la |el )?|la |el )${ORDINAL}(?: (?:receta|sugerencia|opcion))?$`,
    ),
    (m) => ({ type: 'openRecipe', position: ORDINALS[m[1]!]! }),
  ],
  [
    /^(?:(?:empieza|empezar|empecemos|comienza|comenzar|comencemos|vamos) a cocinar|a cocinar|cocinar|vamos|empecemos|comencemos)$/,
    () => ({ type: 'startCooking' }),
  ],
  [/^(?:adapta|adaptar)(?:la|lo)?(?: (?:la|esta) receta)?$/, () => ({ type: 'adapt' })],

  // Perfil (RF-28). El nombre y el alias se toman de la frase original, con sus tildes.
  [
    /^(?:me llamo|mi nombre es|llamame) (.+)$/,
    (m, original) => ({
      type: 'setName',
      name: capitalizeName(tail(original, /^(?:me llamo|mi nombre es|ll[aá]mame)\s+/i, m[1]!)),
    }),
  ],
  [
    /^mi alias (?:es|sera) (.+)$/,
    (m, original) => ({
      type: 'setAlias',
      alias: tail(original, /^mi alias (?:es|ser[aá])\s+/i, m[1]!),
    }),
  ],
  // Datos del perfil (RNF-11, CA-25.2). Borrar solo abre la pregunta: siempre falta «confirmo».
  [
    /^(?:quiero )?(?:borra|borrar|borrame|elimina|eliminar)(?: todos)? (?:mis|los) datos(?: (?:del|de mi) perfil)?$|^(?:borra|elimina) mi perfil$/,
    () => ({ type: 'profileData', action: 'erase' }),
  ],
  [
    /^(?:quiero )?(?:exporta|exportar|exportame|descarga|descargar|descargame|baja|bajar)(?: todos)? (?:mis|los) datos(?: (?:del|de mi) perfil)?$/,
    () => ({ type: 'profileData', action: 'export' }),
  ],
  [
    /^(?:olvida|olvidate|no recuerdes)(?: de)?(?: que)? (.+)$/,
    (m, original) => ({
      type: 'forget',
      item: tail(original, /^(?:olv[ií]da(?:te)?|no recuerdes)(?:\s+de)?(?:\s+que)?\s+/i, m[1]!),
    }),
  ],
  [
    /^(?:(?:pon|pon la|quiero|quiero la|quiero letra) )?(?:letras?|texto) mas grandes?$|^(?:agranda|aumenta|sube) (?:la )?letra$/,
    () => ({ type: 'setPreference', key: 'fontSize', value: 'up' }),
  ],
  [
    /^(?:(?:pon|pon la|quiero|quiero la|quiero letra) )?(?:letras?|texto) mas (?:chicas?|pequenas?)$|^(?:achica|reduce|baja) (?:la )?letra$/,
    () => ({ type: 'setPreference', key: 'fontSize', value: 'down' }),
  ],
  [
    /^(?:(?:pon|activa|quiero) )?(?:el )?(?:alto contraste|contraste alto)$/,
    () => ({ type: 'setPreference', key: 'contrast', value: 'high' }),
  ],
  [
    /^(?:(?:pon|quiero) )?(?:el )?contraste normal$|^(?:quita|desactiva) (?:el )?(?:alto )?contraste$/,
    () => ({ type: 'setPreference', key: 'contrast', value: 'normal' }),
  ],
  [
    /^(?:(?:pon|quiero) )?(?:la )?lectura (breve|corta|detallada|larga|completa)$/,
    (m) => ({
      type: 'setPreference',
      key: 'verbosity',
      value: m[1] === 'breve' || m[1] === 'corta' ? 'breve' : 'detallada',
    }),
  ],
  [
    /^(?:no (?:me )?leas(?: en voz alta)?|deja de leer(?: en voz alta)?|no leas nada)$/,
    () => ({ type: 'setPreference', key: 'speech', value: 'off' }),
  ],
  [
    /^(?:(?:vuelve a )?leer?me en voz alta|(?:vuelve a )?lee en voz alta|activa la lectura en voz alta)$/,
    () => ({ type: 'setPreference', key: 'speech', value: 'on' }),
  ],
  [
    /^(?:mas volumen|sube (?:el )?volumen|subir (?:el )?volumen)$/,
    () => ({ type: 'setPreference', key: 'volume', value: 'up' }),
  ],
  [
    /^(?:menos volumen|baja (?:el )?volumen|bajar (?:el )?volumen)$/,
    () => ({ type: 'setPreference', key: 'volume', value: 'down' }),
  ],

  // Abrir una receta por su nombre: al final, porque "abre …" y "quiero hacer …" son muy amplios.
  [
    new RegExp(
      `^(?:${OPEN_BY_NAME}) (?:la receta (?:de |del )?|el |la |los |las |un |una |unos |unas )?(.+)$`,
    ),
    (m) => ({ type: 'openRecipe', name: m[1]! }),
  ],
];

/** Convierte una frase en un comando; `null` si está vacía. */
export function parseCommand(text: string): Command | null {
  // Las comas se cambian por " y " para no perder las listas.
  const normalized = normalizeSpeech(text.replace(/,/g, ' y '));
  if (!normalized) return null;
  for (const [pattern, build] of RULES) {
    const match = normalized.match(pattern);
    if (match) return build(match, text);
  }
  return { type: 'ask', question: questionText(text) };
}

// «Chef, pregunta: ¿…?» es la forma de pedir una pregunta; la palabra no es parte de ella.
const QUESTION_PREFIX = /^\s*pregunt(?:a|o|ar)\s*[:,]?\s+(?=\S)/i;

function questionText(text: string): string {
  return text.replace(QUESTION_PREFIX, '').trim();
}
