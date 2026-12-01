// Resúmenes de una línea de cada sección del perfil: se ven con la sección cerrada, así se
// revisa el estado de todo sin abrir nada (RF-25, RF-28, RF-41).

import type { InputChannel, Profile } from '@chef/shared';

export const INPUT_LABELS: Record<InputChannel, string> = {
  voz: 'Voz',
  gestos: 'Gestos',
  tactil: 'Táctil',
};

const FONT_SUMMARY = {
  normal: 'Letra normal',
  grande: 'Letra grande',
  extragrande: 'Letra muy grande',
};

/** Los datos guardan la dieta sin tilde; se muestra con ella. */
export const dietLabel = (diet: string) => (diet === 'omnivora' ? 'omnívora' : diet);

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function pantrySummary(profile: Profile): string {
  return plural(profile.pantry.length, 'ingrediente', 'ingredientes');
}

export function accessibilitySummary(profile: Profile): string {
  const a = profile.accessibility;
  const channels = a.activeInputs.map((channel) => INPUT_LABELS[channel]).join(', ');
  return [channels, FONT_SUMMARY[a.fontSize], a.highContrast && 'Alto contraste']
    .filter(Boolean)
    .join(' · ');
}

export function assistantSummary(profile: Profile, skillLabel: string): string {
  return `${skillLabel} · ${capitalize(profile.emotional.assistantTone)}`;
}

export function communitySummary(profile: Profile): string {
  return profile.community?.alias || 'Alias sin definir';
}

export const learnedSummary = (count: number) => plural(count, 'cosa', 'cosas');
export const dishesSummary = (count: number) => plural(count, 'receta', 'recetas');
export const DATA_SUMMARY = 'Se guardan solo en este teléfono';
