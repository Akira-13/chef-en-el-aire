import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toProfile, toRecipes } from '@chef/shared';
import type { RawProfileBook, RawRecipeBook } from '@chef/shared';
import rawProfiles from '../../../datos/perfiles.json';
import rawRecipes from '../../../datos/recetas.json';
import { clearCookingSession, saveCookingStep } from '../cooking/session';
import { commandBus } from '../core/commandBus';
import { output } from '../core/services';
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

let where = '/';

function Where() {
  where = useLocation().pathname;
  return null;
}

async function render() {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <HomeScreen />
        <Where />
      </MemoryRouter>,
    );
  });
}

async function voice(command: Parameters<typeof commandBus.emit>[0]) {
  await act(async () => {
    commandBus.emit(command, 'voice');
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
    where = '/';
    vi.mocked(output.announce).mockClear();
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

  it('las tarjetas de sugerencias y "Continuar receta" son controles de la navegación por foco (RF-14)', async () => {
    saveCookingStep(recipes[0].id, 2);
    await render();
    const cards = container.querySelectorAll('ul a[href^="/receta/"][data-nav]');
    expect(cards).toHaveLength(3);
    expect(container.querySelector('a[href^="/cocinar/"][data-nav]')).not.toBeNull();
  });

  it('"abre la segunda" abre la sugerencia 2 (RF-14)', async () => {
    await render();
    const second = container.querySelectorAll('ul a[href^="/receta/"]')[1]!;
    await voice({ type: 'openRecipe', position: 2 });
    expect(`${where}`).toBe(second.getAttribute('href'));
  });

  it('una posición que no existe se dice y no navega', async () => {
    await render();
    await voice({ type: 'openRecipe', position: 7 });
    expect(where).toBe('/');
    expect(output.announce).toHaveBeenCalledWith({
      text: 'No hay una sugerencia número 7.',
      kind: 'info',
    });
  });

  it('con un nombre que coincide con una receta la abre (RF-14)', async () => {
    await render();
    await voice({ type: 'openRecipe', name: 'Lomo saltado' });
    expect(where).toBe('/receta/REC-002');
  });

  it('con un nombre que coincide con varias las muestra y dice cuántas son (RF-14)', async () => {
    await render();
    await voice({ type: 'openRecipe', name: 'pollo' });
    expect(where).toBe('/');
    expect(container.querySelector('input')?.value).toBe('pollo');
    expect(output.announce).toHaveBeenLastCalledWith({
      text: expect.stringMatching(/^Encontré \d+ recetas/),
      kind: 'info',
    });
  });

  it('con un nombre que no existe lo dice y no navega', async () => {
    await render();
    await voice({ type: 'openRecipe', name: 'sushi' });
    expect(where).toBe('/');
    expect(output.announce).toHaveBeenCalledWith({
      text: 'No encontré esa receta.',
      kind: 'info',
    });
  });
});
