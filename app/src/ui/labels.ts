// Textos e ilustraciones de la interfaz asociados a valores de los datos.

import type { Difficulty } from '@chef/shared';
import type { IconName } from './icons';

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  basico: 'fácil',
  intermedio: 'intermedio',
  avanzado: 'avanzado',
};

// Ícono de cada plato. No hay fotos en el repositorio (y una foto externa rompería el uso sin
// conexión), así que el plato se representa con un ícono sobre un fondo cálido.
const RECIPE_ICON: Record<string, IconName> = {
  'REC-001': 'cooking-pot',
  'REC-002': 'beef',
  'REC-003': 'cooking-pot',
  'REC-004': 'egg-fried',
  'REC-005': 'utensils',
  'REC-006': 'salad',
  'REC-007': 'soup',
  'REC-008': 'flame',
  'REC-009': 'fish',
  'REC-010': 'soup',
};

export function recipeIcon(recipeId: string): IconName {
  return RECIPE_ICON[recipeId] ?? 'utensils';
}

export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
