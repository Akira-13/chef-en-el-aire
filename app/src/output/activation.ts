// El navegador no deja sonar nada (voz ni Web Audio) hasta que la persona toca la pantalla o
// pulsa una tecla. Intentarlo antes falla igual (speechSynthesis da `not-allowed`) y además Chrome
// lo marca como API obsoleta y deja un aviso en la consola (Lighthouse).

type WithActivation = Navigator & { userActivation?: { hasBeenActive: boolean } };

/** True si ya hubo una interacción, o si el navegador no permite saberlo. */
export function canPlayAudio(): boolean {
  const activation = (navigator as WithActivation).userActivation;
  return activation ? activation.hasBeenActive : true;
}
