// Esquemas zod de la respuesta del LLM: la receta con la misma estructura de datos/recetas.json
// (CA-04.3) y la lista de cambios. Viven en el servidor porque solo el Gateway interpreta
// texto del modelo. Son tolerantes con detalles menores (números como texto, categorías de
// alérgeno desconocidas) y estrictos con la estructura.

import { z } from 'zod';
import {
  ALLERGEN_CATEGORIES,
  COMMAND_LABELS,
  type AllergenCategory,
  type Command,
  type CommandType,
  type RecipeChange,
  type ScreenId,
  type SubstituteReason,
} from '@chef/shared';

const ALLERGENS: readonly string[] = ALLERGEN_CATEGORIES;
const SUBSTITUTE_REASONS: readonly string[] = [
  ...ALLERGEN_CATEGORIES,
  'despensa',
  'gusto',
  'picante',
  'vegetariano',
];

// Los alérgenos que declara el modelo no se usan para decidir nada (el validador revisa los
// nombres), así que una categoría desconocida se descarta en vez de invalidar la receta.
const allergenList = z
  .array(z.string())
  .default([])
  .transform((items) => items.filter((a): a is AllergenCategory => ALLERGENS.includes(a)));

const optionalText = z
  .string()
  .nullish()
  .transform((value) => value ?? undefined);

const substituteSchema = z.object({
  nombre: z.string(),
  cantidad: z.coerce.number(),
  unidad: z.string(),
  motivo: z
    .string()
    .transform((m): SubstituteReason =>
      SUBSTITUTE_REASONS.includes(m) ? (m as SubstituteReason) : 'gusto',
    ),
});

const ingredientSchema = z.object({
  id: z.string(),
  nombre: z.string().min(1),
  cantidad: z.coerce.number(),
  unidad: z.string(),
  alergenos: allergenList,
  sustitutos: z.array(substituteSchema).default([]),
});

const stepSchema = z.object({
  n: z.coerce.number().int(),
  texto: z.string().min(1),
  texto_corto: z.string().default(''),
  temporizador_seg: z.coerce
    .number()
    .nullish()
    .transform((value) => value ?? null),
  nombre_temporizador: optionalText,
  pista_listo: optionalText,
  advertencia: optionalText,
});

export const rawRecipeSchema = z.object({
  id: z.string(),
  nombre: z.string().min(1),
  descripcion: z.string().default(''),
  porciones: z.coerce.number().positive(),
  dificultad: z.enum(['basico', 'intermedio', 'avanzado']),
  tiempo_total_min: z.coerce.number(),
  etiquetas: z.array(z.string()).default([]),
  alergenos: allergenList,
  ingredientes: z.array(ingredientSchema).min(1),
  pasos: z.array(stepSchema).min(1),
  celebracion: z.string().default(''),
});

const CHANGE_KINDS: Record<string, RecipeChange['kind']> = {
  ingrediente: 'ingredient',
  paso: 'step',
  porciones: 'servings',
  ingredient: 'ingredient',
  step: 'step',
  servings: 'servings',
};

export const changeSchema = z.object({
  // El modelo a veces devuelve null o un valor inesperado; se acepta y se trata como
  // ingrediente porque el validador de alérgenos siempre revisa la receta resultante.
  tipo: z
    .unknown()
    .optional()
    .transform((value) => (typeof value === 'string' ? value : '')),
  objetivo: z
    .union([z.string(), z.number()])
    .nullish()
    .transform((value) => (value == null ? undefined : String(value))),
  antes: z.coerce.string().default(''),
  despues: z.coerce.string().default(''),
  motivo: z.string(),
});

export const adaptationSchema = z.object({
  receta: rawRecipeSchema,
  cambios: z.array(changeSchema).default([]),
});

export function toRecipeChange(change: z.output<typeof changeSchema>): RecipeChange {
  return {
    kind: CHANGE_KINDS[change.tipo] ?? 'ingredient',
    ...(change.objetivo !== undefined && { target: change.objetivo }),
    before: change.antes,
    after: change.despues,
    reason: change.motivo,
  };
}

// Respuesta de /ask: la respuesta breve y, opcionalmente, el detalle que se muestra al pedirlo.
export const answerSchema = z.object({
  respuesta: z.string().trim().min(1),
  mas_detalle: optionalText.transform((value) => value?.trim() || undefined),
});

// Respuesta de /explain cuando el paso no trae su señal de listo en los datos.
export const explanationSchema = z.object({
  explicacion: z.string().trim().min(1),
  pista_listo: z.string().trim().min(1),
});

// Intención: un `Command` de la unión de shared. Es la primera capa de validación de lo que
// devuelve el modelo; las otras dos (tipo permitido y nunca `confirm`) las aplica el parser.
const text = z.string().trim().min(1).max(200);
const bare = <T extends string>(type: T) => z.object({ type: z.literal(type) });
const named = <T extends string>(type: T) =>
  z.object({ type: z.literal(type), name: text.optional() });

// Una entrada por variante de `Command`: si se agrega una a la unión, esto deja de compilar
// hasta que se agregue su esquema aquí.
const commandVariants = {
  next: bare('next'),
  previous: bare('previous'),
  repeat: bare('repeat'),
  pause: bare('pause'),
  resume: bare('resume'),
  confirm: bare('confirm'),
  cancel: bare('cancel'),
  startTimer: named('startTimer'),
  stopTimer: named('stopTimer'),
  queryTimer: named('queryTimer'),
  dismissAlert: bare('dismissAlert'),
  explain: bare('explain'),
  help: bare('help'),
  whereAmI: bare('whereAmI'),
  substitute: z.object({ type: z.literal('substitute'), ingredient: text }),
  ask: z.object({ type: z.literal('ask'), question: text }),
  search: z.object({ type: z.literal('search'), query: text }),
  addPantry: z.object({ type: z.literal('addPantry'), items: z.array(text).min(1).max(30) }),
  rate: z.object({ type: z.literal('rate'), value: z.enum(['up', 'down']) }),
  feeling: z.object({
    type: z.literal('feeling'),
    feeling: z.enum(['nervous', 'tired', 'confused', 'happy']),
  }),
  skip: bare('skip'),
  cameraOn: bare('cameraOn'),
  cameraOff: bare('cameraOff'),
  lockGestures: z.object({
    type: z.literal('lockGestures'),
    seconds: z.number().positive().max(3600).optional(),
  }),
  setServings: z.object({
    type: z.literal('setServings'),
    servings: z.number().int().positive().max(100),
  }),
  openCommunity: bare('openCommunity'),
  share: bare('share'),
  applaud: bare('applaud'),
  comment: z.object({ type: z.literal('comment'), text }),
  goHome: bare('goHome'),
  openProfile: bare('openProfile'),
  back: bare('back'),
  openRecipe: z
    .object({
      type: z.literal('openRecipe'),
      name: text.optional(),
      position: z.number().int().positive().max(20).optional(),
    })
    // Sin nombre ni posición no hay receta que abrir.
    .refine((c) => c.name !== undefined || c.position !== undefined),
  startCooking: bare('startCooking'),
  adapt: bare('adapt'),
  setName: z.object({ type: z.literal('setName'), name: text }),
  allergy: z.object({
    type: z.literal('allergy'),
    action: z.enum(['add', 'remove']),
    allergen: text,
  }),
  setPreference: z.object({
    type: z.literal('setPreference'),
    key: z.enum(['fontSize', 'contrast', 'verbosity', 'speech', 'volume']),
    value: text,
  }),
  setAlias: z.object({ type: z.literal('setAlias'), alias: text }),
  profileData: z.object({ type: z.literal('profileData'), action: z.enum(['export', 'erase']) }),
  forget: z.object({ type: z.literal('forget'), item: text }),
} satisfies { [K in CommandType]: z.ZodType<Extract<Command, { type: K }>> };

export const commandSchema = z.union(
  Object.values(commandVariants) as unknown as [z.ZodType<Command>, z.ZodType<Command>],
);

export const intentAnswerSchema = z.object({ comando: commandSchema.nullable() });

export const COMMAND_TYPES = Object.keys(COMMAND_LABELS) as [CommandType, ...CommandType[]];

export const SCREEN_IDS: [ScreenId, ...ScreenId[]] = [
  'home',
  'recipe',
  'cooking',
  'celebration',
  'profile',
  'onboarding',
  'community',
];
