import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Command } from '@chef/shared';
import { commandBus } from './core/commandBus';
import { NavigationCommands } from './App';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const announce = vi.hoisted(() => vi.fn());
vi.mock('./core/services', () => ({ output: { announce }, useProfile: () => ({}) }));
// App.tsx importa las capas de entrada y salida, que no hacen falta para probar las rutas.
vi.mock('./input', () => ({ InputLayer: () => null }));
vi.mock('./output/OutputLayer', () => ({ OutputLayer: () => null }));
vi.mock('./cooking/TimerHost', () => ({ TimerHost: () => null }));
vi.mock('./theme/useThemeFromProfile', () => ({ useThemeFromProfile: () => undefined }));

let container: HTMLElement;
let root: Root;
let where = '';

function Where() {
  where = useLocation().pathname;
  return null;
}

async function open(entries: string[], index = entries.length - 1) {
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={entries} initialIndex={index}>
        <NavigationCommands />
        <Where />
      </MemoryRouter>,
    ),
  );
}

async function send(command: Command) {
  await act(async () => {
    commandBus.emit(command, 'voice');
  });
}

beforeEach(() => {
  announce.mockClear();
  container = document.createElement('div');
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
});

describe('comandos globales de navegación (RF-14, RF-24)', () => {
  it('goHome lleva al inicio desde la receta', async () => {
    await open(['/', '/receta/REC-001']);
    await send({ type: 'goHome' });
    expect(where).toBe('/');
  });

  it('openProfile abre el perfil', async () => {
    await open(['/']);
    await send({ type: 'openProfile' });
    expect(where).toBe('/perfil');
  });

  it('back vuelve a la pantalla anterior', async () => {
    await open(['/', '/receta/REC-001']);
    await send({ type: 'back' });
    expect(where).toBe('/');
  });

  it('back en un enlace directo, sin historial, lleva al inicio', async () => {
    await open(['/receta/REC-001']);
    await send({ type: 'back' });
    expect(where).toBe('/');
  });

  it('back en el inicio no hace nada y lo dice', async () => {
    await open(['/']);
    await send({ type: 'back' });
    expect(where).toBe('/');
    expect(announce).toHaveBeenCalledWith({ text: 'Ya estás en el inicio', kind: 'info' });
  });

  it.each(['goHome', 'openProfile', 'back'] as const)(
    'en la cocina %s no navega y pide terminar o pausar la receta',
    async (type) => {
      await open(['/cocinar/REC-001']);
      await send({ type });
      expect(where).toBe('/cocinar/REC-001');
      expect(announce).toHaveBeenCalledWith({
        text: 'Termina o pausa la receta para salir',
        kind: 'info',
      });
    },
  );

  it('en la celebración goHome y back los atiende la pantalla, no la ruta global', async () => {
    await open(['/', '/listo/REC-001']);
    await send({ type: 'goHome' });
    await send({ type: 'back' });
    expect(where).toBe('/listo/REC-001');
  });
});
