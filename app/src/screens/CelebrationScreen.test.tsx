import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commandBus } from '../core/commandBus';
import { CelebrationScreen } from './CelebrationScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../core/recipes', () => ({
  useRecipe: () => ({
    recipe: { id: 'REC-001', name: 'Ají de gallina', celebration: '¡Tu ají está listo!' },
  }),
}));
vi.mock('../community/ShareAchievementButton', () => ({ ShareAchievementButton: () => null }));

let container: HTMLElement;
let root: Root;

const byLabel = (label: string) =>
  container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);

describe('CelebrationScreen (RF-40, RF-31)', () => {
  beforeEach(async () => {
    localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/listo/REC-001']}>
          <Routes>
            <Route path="/listo/:recipeId" element={<CelebrationScreen />} />
            <Route path="/" element={<p>inicio</p>} />
          </Routes>
        </MemoryRouter>,
      );
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it('muestra el mensaje de la receta (RF-40)', () => {
    expect(container.querySelector('h1')?.textContent).toBe('¡Tu ají está listo!');
  });

  it('marca la valoración activa con aria-pressed (RF-31)', async () => {
    expect(byLabel('Me gustó')?.getAttribute('aria-pressed')).toBe('false');
    await act(async () => {
      byLabel('Me gustó')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(byLabel('Me gustó')?.getAttribute('aria-pressed')).toBe('true');
    expect(byLabel('No me gustó')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('salta a inicio con el botón y con el comando (RNF-16)', async () => {
    await act(async () => {
      [...container.querySelectorAll('button')]
        .find((b) => b.textContent === 'saltar')
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(container.textContent).toBe('inicio');
  });

  it('salta con el comando skip de cualquier canal (RNF-16)', async () => {
    await act(async () => commandBus.emit({ type: 'skip' }, 'voice'));
    expect(container.textContent).toBe('inicio');
  });

  it.each(['goHome', 'back'] as const)(
    'el comando %s sale igual que skip, por voz o gesto (RF-14)',
    async (type) => {
      await act(async () => commandBus.emit({ type }, 'gesture'));
      expect(container.textContent).toBe('inicio');
    },
  );
});
