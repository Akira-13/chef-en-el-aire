// Navegación por foco: con `siguiente`, `anterior` y `confirmo` se maneja cualquier pantalla
// sin gestos propios (RF-14, RF-24, RNF-12). Los gestos de deslizar y pulgar arriba, la voz y
// el teclado ya publican esos comandos, así que el mismo hook sirve a todos los canales.
// No se usa en la cocina (allí `next` y `previous` son pasos) ni en la Comunidad (tiene su
// propia navegación).

import { useEffect, useRef } from 'react';
import { useCommands } from '../core/commandBus';
import { output } from '../core/services';

// Controles que entran al recorrido: los nativos, más cualquier elemento marcado con data-nav.
const CONTROL_SELECTOR = [
  'a[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  '[role="button"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[data-nav]',
].join(',');
const DIALOG_SELECTOR = '[role="dialog"], [aria-modal="true"]';
const VOICE_ONLY = '[data-nav-confirm="voice-only"]';
const FOCUSED_MARK = 'data-nav-focused';
const VOICE_ONLY_HINT = 'Para continuar di «confirmo»';

function isAvailable(element: HTMLElement): boolean {
  if (element.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
  return !(element as HTMLButtonElement).disabled;
}

/** Contenedor que se recorre: el diálogo abierto o, si no hay, toda la pantalla. */
function navigationRoot(): HTMLElement | null {
  const dialogs = document.querySelectorAll<HTMLElement>(DIALOG_SELECTOR);
  const dialog = dialogs[dialogs.length - 1];
  if (dialog) return dialog;
  const main = document.querySelector('main');
  // La cabecera y el pie de la pantalla son hermanos de <main>: también se recorren.
  return main?.parentElement ?? main ?? null;
}

function controlsIn(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(CONTROL_SELECTOR)].filter(isAvailable);
}

/** Nombre accesible del control, el mismo que oiría quien usa un lector de pantalla (RF-27). */
function accessibleName(element: HTMLElement): string {
  const label = element.getAttribute('aria-label');
  if (label) return label.trim();
  const labelledBy = element.getAttribute('aria-labelledby');
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
      .filter(Boolean)
      .join(' ');
    if (text) return text;
  }
  const labels = (element as HTMLInputElement).labels;
  const fromLabel = labels?.length ? (labels[0]?.textContent?.trim() ?? '') : '';
  if (fromLabel) return fromLabel;
  const text = element.textContent?.replace(/\s+/g, ' ').trim();
  return (
    text ||
    element.getAttribute('title') ||
    element.getAttribute('placeholder') ||
    'Control sin nombre'
  );
}

function isToggle(element: HTMLElement): boolean {
  const type = (element as HTMLInputElement).type;
  return (
    (element.tagName === 'INPUT' && (type === 'checkbox' || type === 'radio')) ||
    element.hasAttribute('aria-checked') ||
    element.hasAttribute('aria-pressed')
  );
}

function toggleState(element: HTMLElement): boolean {
  if (element.tagName === 'INPUT') return (element as HTMLInputElement).checked;
  return (element.getAttribute('aria-checked') ?? element.getAttribute('aria-pressed')) === 'true';
}

function isTextField(element: HTMLElement): boolean {
  if (element.tagName === 'TEXTAREA' || element.tagName === 'SELECT') return true;
  if (element.tagName !== 'INPUT') return false;
  return !['checkbox', 'radio', 'button', 'submit', 'reset'].includes(
    (element as HTMLInputElement).type,
  );
}

export function useFocusNavigation(): void {
  const marked = useRef<HTMLElement | null>(null);

  function unmark() {
    marked.current?.removeAttribute(FOCUSED_MARK);
    marked.current = null;
  }

  function focusControl(element: HTMLElement) {
    unmark();
    // Una tarjeta con data-nav puede no ser enfocable por sí sola.
    if (
      !element.matches('a[href], button, input, select, textarea') &&
      !element.hasAttribute('tabindex')
    ) {
      element.tabIndex = -1;
    }
    element.focus({ preventScroll: true });
    // El anillo grueso no depende de :focus-visible, que el navegador no siempre aplica
    // cuando el foco se mueve por un gesto o por voz.
    element.setAttribute(FOCUSED_MARK, '');
    marked.current = element;
    element.scrollIntoView?.({ block: 'center' });

    const name = accessibleName(element);
    const voiceOnly = element.matches(VOICE_ONLY);
    output.announce({
      text: voiceOnly ? `${name}. ${VOICE_ONLY_HINT}` : name,
      kind: 'info',
    });
  }

  function move(step: 1 | -1) {
    const root = navigationRoot();
    if (!root) return;
    const controls = controlsIn(root);
    if (controls.length === 0) return;
    const current = controls.findIndex((control) => control === document.activeElement);
    const next =
      current === -1
        ? step === 1
          ? 0
          : controls.length - 1
        : (current + step + controls.length) % controls.length;
    const target = controls[next];
    if (target) focusControl(target);
  }

  function confirm(channel: string) {
    const root = navigationRoot();
    const active = document.activeElement;
    if (!root || !(active instanceof HTMLElement) || !controlsIn(root).includes(active)) return;

    // CA-06.2: el control de seguridad alimentaria solo se activa diciendo «confirmo»; el
    // gesto, el toque de foco y el teclado nunca lo activan.
    if (active.matches(VOICE_ONLY)) {
      if (channel !== 'voice') output.announce({ text: VOICE_ONLY_HINT, kind: 'info' });
      return;
    }
    // Si hay un control de seguridad pendiente, la pantalla atiende el «confirmo» hablado
    // por su cuenta: hacer clic aquí también sería una doble activación.
    if (channel === 'voice' && root.querySelector(VOICE_ONLY)) return;
    if (isTextField(active)) return;

    active.click();
    if (isToggle(active)) {
      const wasOn = active.tagName === 'INPUT' ? null : toggleState(active);
      // Los casilleros nativos ya cambiaron; en los demás, el atributo se actualiza al pintar.
      const isOn = wasOn === null ? toggleState(active) : !wasOn;
      output.announce({
        text: `${accessibleName(active)}: ${isOn ? 'activado' : 'desactivado'}`,
        kind: 'info',
      });
    }
  }

  useCommands(({ command, channel }) => {
    if (command.type === 'next') move(1);
    else if (command.type === 'previous') move(-1);
    else if (command.type === 'confirm') confirm(channel);
  });

  // Al salir de la pantalla no queda ningún anillo pegado.
  useEffect(() => unmark, []);
}
