import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Channel, Command } from '@chef/shared';
import { commandBus } from '../core/commandBus';
import { useFocusNavigation } from './useFocusNavigation';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const announce = vi.hoisted(() => vi.fn());
vi.mock('../core/services', () => ({ output: { announce } }));

const onGo = vi.fn();
const onDanger = vi.fn();
const onToggle = vi.fn();

function Page({ withDialog = false, withDanger = false }) {
  useFocusNavigation();
  return (
    <div>
      <header>
        <button type="button" aria-label="Volver" onClick={() => onGo('volver')} />
      </header>
      <main tabIndex={-1}>
        <a href="#receta" onClick={() => onGo('enlace')}>
          Ají de gallina
        </a>
        <div data-nav tabIndex={-1} onClick={() => onGo('tarjeta')}>
          Tarjeta sin botón
        </div>
        <label>
          <input type="checkbox" onChange={() => onToggle()} />
          Sin gluten
        </label>
        <button type="button" disabled>
          Deshabilitado
        </button>
        {withDanger && (
          <button type="button" data-nav-confirm="voice-only" onClick={onDanger}>
            Confirmo, usar igual
          </button>
        )}
      </main>
      <footer>
        <button type="button" onClick={() => onGo('empezar')}>
          Empezar a cocinar
        </button>
      </footer>
      {withDialog && (
        <div role="dialog" aria-modal="true" aria-label="Aviso">
          <button type="button">Aceptar</button>
          <button type="button">Rechazar</button>
        </div>
      )}
    </div>
  );
}

let container: HTMLElement;
let root: Root;

async function render(props: { withDialog?: boolean; withDanger?: boolean } = {}) {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<Page {...props} />));
}

async function send(command: Command, channel: Channel = 'gesture') {
  await act(async () => {
    commandBus.emit(command, channel);
  });
}

const focusedName = () => {
  const active = document.activeElement as HTMLInputElement | null;
  return (
    active?.getAttribute('aria-label') ??
    active?.labels?.[0]?.textContent?.trim() ??
    active?.textContent?.trim()
  );
};

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  announce.mockClear();
  onGo.mockClear();
  onDanger.mockClear();
  onToggle.mockClear();
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe('useFocusNavigation (RF-14, RNF-12)', () => {
  it('recorre los controles en orden de lectura y vuelve al inicio (CA-06.2)', async () => {
    await render();
    const order: (string | undefined)[] = [];
    for (let i = 0; i < 6; i++) {
      await send({ type: 'next' });
      order.push(focusedName());
    }
    // La tarjeta con data-nav cuenta; el botón deshabilitado, no.
    expect(order).toEqual([
      'Volver',
      'Ají de gallina',
      'Tarjeta sin botón',
      'Sin gluten',
      'Empezar a cocinar',
      'Volver',
    ]);
  });

  it('previous retrocede y desde el inicio salta al último control', async () => {
    await render();
    await send({ type: 'previous' });
    expect(focusedName()).toBe('Empezar a cocinar');
    await send({ type: 'previous' });
    expect(focusedName()).toBe('Sin gluten');
  });

  it('centra el control enfocado, lo marca con el anillo y dice su nombre (RF-27)', async () => {
    await render();
    await send({ type: 'next' });
    await send({ type: 'next' });
    expect(Element.prototype.scrollIntoView).toHaveBeenLastCalledWith({ block: 'center' });
    expect(document.activeElement?.hasAttribute('data-nav-focused')).toBe(true);
    expect(container.querySelectorAll('[data-nav-focused]')).toHaveLength(1);
    expect(announce).toHaveBeenLastCalledWith({
      text: 'Ají de gallina',
      kind: 'info',
      interrupt: true,
    });
  });

  it('confirm hace clic en el control enfocado', async () => {
    await render();
    await send({ type: 'next' });
    await send({ type: 'next' });
    await send({ type: 'confirm' });
    expect(onGo).toHaveBeenCalledWith('enlace');
  });

  it('confirm alterna un casillero y anuncia el estado nuevo', async () => {
    await render();
    for (let i = 0; i < 4; i++) await send({ type: 'next' });
    await send({ type: 'confirm' });
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenLastCalledWith({
      text: 'Sin gluten: activado',
      kind: 'info',
      interrupt: true,
    });
    await send({ type: 'confirm' });
    expect(announce).toHaveBeenLastCalledWith({
      text: 'Sin gluten: desactivado',
      kind: 'info',
      interrupt: true,
    });
  });

  it('confirm sin un control enfocado no hace nada', async () => {
    await render();
    await send({ type: 'confirm' });
    expect(onGo).not.toHaveBeenCalled();
  });

  it('un control voice-only no se activa con confirm de gesto y avisa que se diga «confirmo» (CA-06.2)', async () => {
    await render({ withDanger: true });
    await send({ type: 'previous' });
    await send({ type: 'previous' });
    expect(focusedName()).toBe('Confirmo, usar igual');
    expect(announce).toHaveBeenLastCalledWith({
      text: 'Confirmo, usar igual. Para continuar di «confirmo»',
      kind: 'info',
      interrupt: true,
    });
    for (const channel of ['gesture', 'touch', 'keyboard'] as const) {
      await send({ type: 'confirm' }, channel);
    }
    expect(onDanger).not.toHaveBeenCalled();
    expect(announce).toHaveBeenLastCalledWith({
      text: 'Para continuar di «confirmo»',
      kind: 'info',
      interrupt: true,
    });
  });

  it('confirm por voz no activa por su cuenta cuando la pantalla lo atiende (CA-06.2)', async () => {
    await render({ withDanger: true });
    await send({ type: 'next' });
    await send({ type: 'confirm' }, 'voice');
    // La pantalla con el bloqueo atiende el «confirmo» hablado: aquí no hay doble activación.
    expect(onGo).not.toHaveBeenCalled();
    expect(onDanger).not.toHaveBeenCalled();
  });

  it('con un diálogo abierto el foco solo recorre el diálogo', async () => {
    await render({ withDialog: true });
    const seen: (string | undefined)[] = [];
    for (let i = 0; i < 4; i++) {
      await send({ type: 'next' });
      seen.push(focusedName());
    }
    expect(seen).toEqual(['Aceptar', 'Rechazar', 'Aceptar', 'Rechazar']);
    await send({ type: 'previous' });
    expect(focusedName()).toBe('Aceptar');
  });

  it('al desmontarse ya no responde a los comandos', async () => {
    await render();
    await act(async () => root.render(<div />));
    await send({ type: 'next' });
    expect(announce).not.toHaveBeenCalled();
  });
});
