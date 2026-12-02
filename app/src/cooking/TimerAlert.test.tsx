import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../core/services', () => ({
  output: { announce: vi.fn(), cue: vi.fn() },
  useProfile: () => ({ accessibility: { timerAlert: {} } }),
}));

import { commandBus } from '../core/commandBus';
import { TimerAlert } from './TimerHost';
import type { Timer } from './timers';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const timer: Timer = {
  name: 'pollo',
  durationSeconds: 25 * 60,
  endsAt: 0,
};

let container: HTMLDivElement;
let root: Root;

function show(props: { pending?: number; fullScreen?: boolean }) {
  return act(async () =>
    root.render(
      <TimerAlert
        timer={timer}
        pending={props.pending ?? 0}
        fullScreen={props.fullScreen ?? true}
        flash={false}
      />,
    ),
  );
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('alerta de temporizador', () => {
  it('a pantalla completa es modal, enfoca «Listo» y usa un ícono SVG (CA-20.1)', async () => {
    await show({ fullScreen: true });
    const dialog = container.querySelector('[role="alertdialog"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(container.textContent).toContain('¡Terminó pollo!');
    expect(container.textContent).toContain('Temporizador de 25 minutos');
    expect(container.textContent).not.toContain('⏰');
    expect(dialog.querySelector('svg')?.getAttribute('width')).toBe('80');
    expect(document.activeElement?.textContent).toBe('Listo');
  });

  it('como banner no es modal y usa un ícono menor (RF-17)', async () => {
    await show({ fullScreen: false });
    const dialog = container.querySelector('[role="alertdialog"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('false');
    expect(dialog.querySelector('svg')?.getAttribute('width')).toBe('56');
  });

  it('avisa de las alertas pendientes en singular y plural (RF-16)', async () => {
    await show({ pending: 0 });
    expect(container.textContent).not.toContain('alerta');
    await show({ pending: 1 });
    expect(container.textContent).toContain('Hay 1 alerta más después de esta.');
    await show({ pending: 3 });
    expect(container.textContent).toContain('Hay 3 alertas más después de esta.');
  });

  it('«Listo» publica dismissAlert (RF-17)', async () => {
    const seen: string[] = [];
    const off = commandBus.subscribe(({ command }) => seen.push(command.type));
    await show({});
    await act(async () => container.querySelector('button')!.click());
    off();
    expect(seen).toContain('dismissAlert');
  });
});
