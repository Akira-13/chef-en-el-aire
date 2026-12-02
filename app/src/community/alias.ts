// Alias público de la Comunidad (RF-33): lo único que se publica de la persona. No puede ser su
// nombre real ni mencionar su salud.

import { COMMUNITY_LIMITS } from '@chef/shared';
import { normalizeText } from '../personalization/text';

/** El mismo límite que acepta el servidor de la Comunidad. */
export const ALIAS_MAX_LENGTH = COMMUNITY_LIMITS.aliasMaxLength;

export type AliasValidation = { ok: true; alias: string } | { ok: false; error: string };

const words = (text: string) =>
  normalizeText(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

// Palabras que revelan salud (RF-34, RNF-09): el alias es público, así que no se aceptan.
const HEALTH_WORDS =
  /\b(?:alergi\w*|alergic\w*|intoleran\w*|celiac\w*|diabet\w*|hipertens\w*|enferm\w*|sin gluten|sin lactosa)\b/;

export function validateAlias(alias: string, profileName: string): AliasValidation {
  const trimmed = alias.trim().replace(/\s+/g, ' ');
  if (!trimmed) return { ok: false, error: 'Escribe un alias.' };
  if (trimmed.length > ALIAS_MAX_LENGTH) {
    return { ok: false, error: `El alias puede tener hasta ${ALIAS_MAX_LENGTH} caracteres.` };
  }
  const nameWords = words(profileName);
  const aliasWords = words(trimmed);
  if (nameWords.length > 0 && nameWords.every((word) => aliasWords.includes(word))) {
    return { ok: false, error: 'Usa un alias, no tu nombre real.' };
  }
  if (HEALTH_WORDS.test(normalizeText(trimmed))) {
    return { ok: false, error: 'No pongas datos de tu salud en el alias.' };
  }
  return { ok: true, alias: trimmed };
}
