// Alergias y dieta que el usuario declara (RF-28). Solo reglas, sin interfaz.

import {
  ALLERGEN_CATEGORIES,
  ALLERGEN_LABELS,
  findAllergensInText,
  type AllergenCategory,
} from '@chef/shared';
import { normalizeText } from '../personalization/text';

/**
 * Dietas que existen en los datos de los perfiles (datos/perfiles.json). `explicit.diet` es un
 * texto libre y el motor de sustituciones reconoce «vegetarian»/«vegan» dentro de él, así que
 * no se inventan valores nuevos.
 */
export const DIET_LABELS: Record<string, string> = {
  omnivora: 'Como de todo',
  vegetariana: 'Vegetariana',
};

/** Agrega o quita una alergia sin duplicar y conservando el orden de las categorías. */
export function withAllergy(
  allergies: readonly AllergenCategory[],
  category: AllergenCategory,
  on: boolean,
): AllergenCategory[] {
  const rest = allergies.filter((a) => a !== category);
  const next = on ? [...rest, category] : rest;
  return ALLERGEN_CATEGORIES.filter((c) => next.includes(c));
}

// Nombre de la categoría como patrón («frutos secos» o «fruto seco»), solo para las que el
// diccionario no reconoce por su propio nombre. Las demás las resuelve el diccionario, que además
// sabe que «leche de soya» no es leche.
const LABEL_PATTERNS = ALLERGEN_CATEGORIES.filter(
  (category) =>
    !findAllergensInText(ALLERGEN_LABELS[category]).some((m) => m.allergen === category),
).map((category) => {
  const words = normalizeText(ALLERGEN_LABELS[category])
    .split(' ')
    .map((word) => `${word.replace(/s$/, '')}(?:e?s)?`);
  return { category, pattern: new RegExp(`(?:^|[^a-z])${words.join(' ')}(?:$|[^a-z])`) };
});

/**
 * Alérgenos que nombra una frase dictada («cacahuate», «los mariscos», «frutos secos»). Reconoce el
 * nombre de la categoría y, para lo demás, el mismo diccionario del validador (RF-07): así
 * «cacahuate» es maní sin escribir otra lista. Si no reconoce nada devuelve una lista vacía.
 */
export function allergensFromSpeech(spoken: string): AllergenCategory[] {
  const text = normalizeText(spoken).replace(/[^a-z0-9]+/g, ' ');
  const found = new Set<AllergenCategory>(
    LABEL_PATTERNS.filter(({ pattern }) => pattern.test(text)).map(({ category }) => category),
  );
  for (const match of findAllergensInText(spoken)) found.add(match.allergen);
  return ALLERGEN_CATEGORIES.filter((c) => found.has(c));
}

/** «maní, leche y gluten» */
export function allergenList(allergies: readonly AllergenCategory[]): string {
  const labels = allergies.map((a) => ALLERGEN_LABELS[a]);
  return labels.length > 1
    ? `${labels.slice(0, -1).join(', ')} y ${labels.at(-1)}`
    : (labels[0] ?? '');
}

/** Cómo quedan las alergias después de un cambio por voz: «Evitas: maní y leche.» */
export function allergiesSummary(allergies: readonly AllergenCategory[]): string {
  return allergies.length > 0
    ? `Evitas: ${allergenList(allergies)}.`
    : 'No tienes alergias marcadas.';
}
