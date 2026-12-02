// Nombre del perfil que se crea en la bienvenida (CA-22.3). Solo reglas, sin interfaz.

export const PROFILE_NAME_MAX_LENGTH = 40;

export type ProfileNameValidation = { ok: true; name: string } | { ok: false; error: string };

/** Quita espacios sobrantes y comprueba que el nombre no esté vacío ni sea demasiado largo. */
export function validateProfileName(name: string): ProfileNameValidation {
  const trimmed = name.trim().replace(/\s+/g, ' ');
  if (!trimmed) return { ok: false, error: 'Escribe tu nombre.' };
  if (trimmed.length > PROFILE_NAME_MAX_LENGTH) {
    return {
      ok: false,
      error: `Tu nombre puede tener hasta ${PROFILE_NAME_MAX_LENGTH} caracteres.`,
    };
  }
  return { ok: true, name: trimmed };
}

/** Dos nombres son el mismo si solo cambian mayúsculas o espacios. */
export function sameProfileName(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase('es') === b.trim().toLocaleLowerCase('es');
}

/** Nombre que se usa cuando la bienvenida se maneja con gestos y no se puede dictar. */
export const DEFAULT_PROFILE_NAME = 'Cocinero';

/**
 * Nombre por defecto libre entre los perfiles propios: «Cocinero», «Cocinero 2»… Si el perfil
 * activo ya se llama así (la bienvenida se reinició), se reutiliza.
 */
export function defaultProfileName(ownNames: readonly string[], activeName?: string): string {
  for (let n = 1; ; n += 1) {
    const candidate = n === 1 ? DEFAULT_PROFILE_NAME : `${DEFAULT_PROFILE_NAME} ${n}`;
    if (activeName && sameProfileName(activeName, candidate)) return candidate;
    if (!ownNames.some((name) => sameProfileName(name, candidate))) return candidate;
  }
}
