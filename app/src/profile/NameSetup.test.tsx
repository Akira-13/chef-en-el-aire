// Primer paso de la bienvenida por voz y por gestos (CA-22.3, RF-24).

import 'fake-indexeddb/auto';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Channel, Command } from '@chef/shared';
import { commandBus } from '../core/commandBus';
import { output, profileService } from '../core/services';
import { NameSetup } from './NameSetup';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLElement;
let root: Root;
const onDone = vi.fn();

const input = () => container.querySelector<HTMLInputElement>('input')!;
const settle = () =>
  act(async () => {
    for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
  });

async function emit(command: Command, channel: Channel = 'voice') {
  await act(async () => {
    commandBus.emit(command, channel);
  });
  await settle();
}

beforeEach(async () => {
  localStorage.clear();
  await profileService.ready;
  await profileService.reset();
  onDone.mockClear();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  // Dentro de <main>, como en `Screen`, para que funcione la navegación por foco.
  await act(async () =>
    root.render(
      <main>
        <NameSetup onDone={onDone} />
      </main>,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('NameSetup', () => {
  it('«me llamo Rosa» llena el nombre y pregunta si seguimos (CA-22.3)', async () => {
    const announce = vi.spyOn(output, 'announce');
    await emit({ type: 'setName', name: 'Rosa' });
    expect(input().value).toBe('Rosa');
    expect(announce).toHaveBeenLastCalledWith(
      expect.objectContaining({ text: expect.stringContaining('Hola, Rosa. ¿Seguimos?') }),
    );
    expect(onDone).not.toHaveBeenCalled();

    await emit({ type: 'confirm' });
    expect(onDone).toHaveBeenCalledOnce();
    expect(profileService.getProfile().name).toBe('Rosa');
    announce.mockRestore();
  });

  it('«siguiente» por voz también avanza', async () => {
    await emit({ type: 'setName', name: 'Javier' });
    await emit({ type: 'next' });
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('con gestos, el pulgar arriba sigue como «Cocinero» (RF-24)', async () => {
    await emit({ type: 'confirm' }, 'gesture');
    expect(onDone).toHaveBeenCalledOnce();
    expect(profileService.getProfile().name).toBe('Cocinero');
  });

  it('con el foco en Continuar, el pulgar arriba crea un solo perfil', async () => {
    await emit({ type: 'next' }, 'gesture');
    expect(document.activeElement?.textContent).toBe('Continuar');
    const before = profileService.listProfiles().length;
    await emit({ type: 'confirm' }, 'gesture');
    expect(onDone).toHaveBeenCalledOnce();
    expect(profileService.listProfiles()).toHaveLength(before + 1);
  });

  it('por voz sin nombre pide decirlo y no crea nada', async () => {
    const announce = vi.spyOn(output, 'announce');
    await emit({ type: 'confirm' });
    expect(onDone).not.toHaveBeenCalled();
    expect(announce).toHaveBeenLastCalledWith(
      expect.objectContaining({ text: expect.stringContaining('me llamo') }),
    );
    announce.mockRestore();
  });
});
