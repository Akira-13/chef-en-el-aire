// Comandos de voz que cambian el perfil desde la bienvenida y la pantalla Perfil: alergias,
// ajustes de accesibilidad y nombre (RF-24, RF-25, RF-28). Hacen lo mismo que los controles
// táctiles y anuncian el resultado (RF-27). Usa `services`, así que solo lo importan componentes,
// nunca `profile/index.ts`.

import { ALLERGEN_LABELS } from '@chef/shared';
import { useCommands } from '../core/commandBus';
import { output, profileService } from '../core/services';
import { updateAccessibility } from './AccessibilitySettings';
import { preferenceChange } from './accessibility';
import { allergenList, allergensFromSpeech, allergiesSummary, withAllergy } from './dietary';
import { sameProfileName, validateProfileName } from './name';

const KNOWN_ALLERGENS = Object.values(ALLERGEN_LABELS).join(', ');

/** «soy alérgico al cacahuate», «ya no evito el gluten» (CA-23.3). */
export function useAllergyCommands(): void {
  useCommands(({ command }) => {
    if (command.type !== 'allergy') return;
    const found = allergensFromSpeech(command.allergen);
    // Un alérgeno que no se reconoce no marca nada: adivinar sería peor que preguntar (RF-07).
    if (found.length === 0) {
      output.announce({
        text: `No reconozco «${command.allergen}» como alérgeno. Puedo marcar: ${KNOWN_ALLERGENS}.`,
        short: `No reconozco «${command.allergen}».`,
        kind: 'error',
      });
      return;
    }
    const on = command.action === 'add';
    let allergies = profileService.getProfile().explicit.allergies;
    for (const category of found) allergies = withAllergy(allergies, category, on);
    void profileService.update((p) => ({ ...p, explicit: { ...p.explicit, allergies } }));
    output.announce({
      text: `${on ? 'Marqué' : 'Quité'} ${allergenList(found)}. ${allergiesSummary(allergies)}`,
      short: allergiesSummary(allergies),
      kind: 'info',
    });
  });
}

/** «letra más grande», «alto contraste», «lectura breve», «más volumen» (RF-25). */
export function usePreferenceCommands(): void {
  useCommands(({ command }) => {
    if (command.type !== 'setPreference') return;
    const change = preferenceChange(
      profileService.getProfile().accessibility,
      command.key,
      command.value,
    );
    if (change.patch) void updateAccessibility(change.patch);
    output.announce({ text: change.message, kind: 'info' });
  });
}

/** «me llamo Rosa» en la pantalla Perfil: cambia el nombre del perfil propio activo. */
export function useRenameCommand(): void {
  useCommands(({ command }) => {
    if (command.type !== 'setName') return;
    const profile = profileService.getProfile();
    const summaries = profileService.listProfiles();
    if (summaries.find((p) => p.id === profile.id)?.example) {
      output.announce({
        text: 'Los perfiles de ejemplo no cambian de nombre. Crea el tuyo desde la bienvenida.',
        kind: 'error',
      });
      return;
    }
    const checked = validateProfileName(command.name);
    if (!checked.ok) {
      output.announce({ text: checked.error, kind: 'error' });
      return;
    }
    const taken = summaries.some(
      (p) => !p.example && p.id !== profile.id && sameProfileName(p.name, checked.name),
    );
    if (taken) {
      output.announce({ text: 'Ya existe un perfil con ese nombre.', kind: 'error' });
      return;
    }
    void profileService.update((p) => ({ ...p, name: checked.name }));
    output.announce({ text: `Listo, ahora te llamo ${checked.name}.`, kind: 'success' });
  });
}
