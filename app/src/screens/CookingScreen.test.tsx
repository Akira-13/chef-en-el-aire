import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { Recipe } from '@chef/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCookingSession, saveCookingStep } from '../cooking/session';
import { CookingScreen } from './CookingScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const recipe: Recipe = {
  id: 'REC-T',
  name: 'Sopa de prueba',
  description: '',
  servings: 2,
  difficulty: 'fácil',
  totalMinutes: 20,
  tags: [],
  allergens: [],
  ingredients: [
    { id: 'ING-1', name: 'pollo', quantity: 500, unit: 'g', allergens: [], substitutes: [] },
  ],
  steps: [
    {
      number: 1,
      text: 'Sancocha el pollo.',
      shortText: 'Sancochar',
      timerSeconds: 1500,
      timerName: 'pollo',
      readyCue: 'Blanco por dentro.',
    },
    {
      number: 2,
      text: 'Licúa con cuidado.',
      shortText: 'Licuar',
      timerSeconds: null,
      warning: 'la licuadora caliente salpica.',
    },
  ],
  celebration: '',
} as unknown as Recipe;

vi.mock('../core/recipes', () => ({
  useRecipe: () => ({ status: 'ready', recipe, original: recipe, isAdapted: false }),
  clearAdaptedRecipe: () => undefined,
}));
vi.mock('../assistant/AssistantPanel', () => ({ AssistantPanel: () => null }));
vi.mock('../input', () => ({ ChannelStatus: () => null }));

let container: HTMLElement;
let root: Root;

const byLabel = (label: string) =>
  container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);

async function click(label: string) {
  await act(async () => {
    byLabel(label)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

describe('CookingScreen (RF-11, RF-12)', () => {
  beforeEach(async () => {
    localStorage.clear();
    clearCookingSession();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/cocinar/REC-T']}>
          <Routes>
            <Route path="/cocinar/:recipeId" element={<CookingScreen />} />
            <Route path="/listo/:recipeId" element={<p>listo</p>} />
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

  it('muestra el paso con su señal de listo y el temporizador (RF-11, RF-13)', () => {
    expect(container.textContent).toContain('Sancocha el pollo.');
    expect(container.textContent).toContain('Blanco por dentro.');
    expect(container.textContent).toContain('Iniciar pollo · 25:00');
    expect(container.textContent).toContain('500 g pollo');
  });

  it('muestra el progreso del paso (RF-15)', () => {
    expect(container.textContent).toContain('Paso 1 de 2');
    const bar = container.querySelector('[role="progressbar"]');
    expect(bar?.getAttribute('aria-valuenow')).toBe('1');
    expect(bar?.getAttribute('aria-valuemax')).toBe('2');
  });

  it('deshabilita Anterior en el primer paso y avanza con Siguiente (RF-12)', async () => {
    expect(byLabel('Paso anterior')?.disabled).toBe(true);
    await click('Paso siguiente');
    expect(container.textContent).toContain('Paso 2 de 2');
    expect(byLabel('Paso anterior')?.disabled).toBe(false);
  });

  it('muestra la advertencia del paso y «Terminar receta» en el último (RF-14)', async () => {
    await click('Paso siguiente');
    expect(container.textContent).toContain('Cuidado: la licuadora caliente salpica.');
    expect(byLabel('Terminar receta')?.textContent).toContain('Terminar receta');
  });

  it('retoma el último paso guardado (RF-44)', async () => {
    await act(async () => root.unmount());
    saveCookingStep('REC-T', 1);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/cocinar/REC-T']}>
          <Routes>
            <Route path="/cocinar/:recipeId" element={<CookingScreen />} />
          </Routes>
        </MemoryRouter>,
      );
    });
    expect(container.textContent).toContain('Paso 2 de 2');
  });

  it('cambia Pausar por Continuar y avisa de la pausa (RF-12)', async () => {
    await click('Pausar');
    expect(byLabel('Continuar')).not.toBeNull();
    expect(container.querySelector('[role="status"]')?.textContent).toContain('En pausa');
    await click('Continuar');
    expect(byLabel('Pausar')).not.toBeNull();
  });

  it('el botón de salir mantiene su nombre accesible (RNF-08)', () => {
    expect(byLabel('Salir del modo cocina')).not.toBeNull();
  });
});
