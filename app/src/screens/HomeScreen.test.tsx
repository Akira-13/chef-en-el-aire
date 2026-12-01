import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toProfile, toRecipes } from '@chef/shared';
import type { RawProfileBook, RawRecipeBook } from '@chef/shared';
import rawProfiles from '../../../datos/perfiles.json';
import rawRecipes from '../../../datos/recetas.json';
import { clearCookingSession, saveCookingStep } from '../cooking/session';
import { HomeScreen } from './HomeScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const recipes = toRecipes(rawRecipes as unknown as RawRecipeBook);
const getRecipes = () => recipes;
const profile = toProfile((rawProfiles as unknown as RawProfileBook).perfiles[0]);

// vi.mock se eleva al inicio del archivo: los datos se leen dentro de la fábrica.
vi.mock('../core/recipes', () => ({
  useRecipes: () => ({ status: 'ready', recipes: getRecipes() }),
}));
vi.mock('../core/services', () => ({
  output: { announce: vi.fn(), cue: vi.fn() },
  useProfile: () => profile,
}));

let container: HTMLElement;
let root: Root;

const button = (name: string) =>
  [...container.querySelectorAll('button')].find((b) => b.textContent?.includes(name));

async function render() {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <HomeScreen />
      </MemoryRouter>,
    );
  });
}

async function type(value: string) {
  const input = container.querySelector('input')!;
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('HomeScreen (RF-01, RF-02)', () => {
  beforeEach(() => {
    clearCookingSession();
    container = document.createElement('div');
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
  });

  it('muestra saludo, perfil, comunidad y tres sugerencias con ícono (CA-01.1)', async () => {
    await render();
    expect(container.querySelector('h1')?.textContent).toBe(`Hola, ${profile.name}`);
    expect(container.querySelector('[aria-label="Mi perfil"]')).not.toBeNull();
    expect(container.textContent).toContain('Comunidad');
    expect(container.textContent).toContain('Para ti hoy');
    expect(container.querySelectorAll('ul a[href^="/receta/"]')).toHaveLength(3);
    expect(container.querySelector('ul a svg')).not.toBeNull();
  });

  it('marca el filtro de tiempo con aria-pressed y ofrece quitarlo (CA-01.3)', async () => {
    await render();
    const group = container.querySelector('[role="group"][aria-label="¿Cuánto tiempo tienes?"]');
    expect(group?.querySelectorAll('button')).toHaveLength(3);
    await act(async () => void button('20 min')?.click());
    expect(button('20 min')?.getAttribute('aria-pressed')).toBe('true');
    expect(container.textContent).toContain('Con 20 minutos no hay muchas opciones para ti.');
    await act(async () => void button('Ver sin límite de tiempo')?.click());
    expect(button('20 min')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('avisa cuando la búsqueda no tiene resultados y se puede borrar (CA-02.3)', async () => {
    await render();
    await type('sushi');
    expect(container.textContent).toContain('No encontré recetas para “sushi”. Quizá te sirva:');
    const clear = container.querySelector<HTMLButtonElement>('[aria-label="Borrar búsqueda"]');
    await act(async () => void clear?.click());
    expect(container.querySelector('input')?.value).toBe('');
    expect(container.textContent).toContain('Para ti hoy');
  });

  it('muestra "Sigue cocinando" solo con una sesión en curso (RF-44)', async () => {
    await render();
    expect(container.textContent).not.toContain('Sigue cocinando');
    saveCookingStep(recipes[0].id, 2);
    await act(async () =>
      root.render(
        <MemoryRouter key="b">
          <HomeScreen />
        </MemoryRouter>,
      ),
    );
    expect(container.textContent).toContain('Sigue cocinando');
    expect(container.textContent).toContain('Retomar donde te quedaste');
  });
});
