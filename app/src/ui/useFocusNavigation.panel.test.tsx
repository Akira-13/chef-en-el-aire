// Prueba de integración: la navegación por foco sobre el panel de adaptación real. Verifica
// que el gesto elige las opciones seguras y que «confirmo» activa el bloqueo una sola vez.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  toRecipes,
  type AdaptResponse,
  type AllergenFinding,
  type RawRecipeBook,
  type Recipe,
} from '@chef/shared';
import rawRecipes from '../../../datos/recetas.json';
import { commandBus } from '../core/commandBus';

const mocks = vi.hoisted(() => ({
  adapt: vi.fn(),
  announce: vi.fn(),
  setAdaptedRecipe: vi.fn(),
  clearAdaptedRecipe: vi.fn(),
}));

vi.mock('../core/assistantClient', () => ({ assistantClient: { adapt: mocks.adapt } }));
vi.mock('../core/services', () => ({
  output: { announce: mocks.announce },
  useProfile: () => ({
    skillLevel: 'novato',
    pantry: [],
    explicit: { allergies: ['mani'], dinerRestrictions: [], diet: 'omnivora' },
  }),
}));
vi.mock('../core/recipes', () => ({
  setAdaptedRecipe: mocks.setAdaptedRecipe,
  clearAdaptedRecipe: mocks.clearAdaptedRecipe,
  useRecipe: () => ({ isAdapted: false }),
}));
vi.mock('../community', () => ({ PublishRecipeButton: () => null }));

import { AdaptationPanel } from '../assistant/AdaptationPanel';
import { useFocusNavigation } from './useFocusNavigation';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const original = toRecipes(rawRecipes as unknown as RawRecipeBook).find((r) => r.id === 'REC-008')!;
const adapted: Recipe = { ...original, name: 'Ocopa sin maní' };
const finding: AllergenFinding = {
  ingredientId: 'ING-050',
  ingredientName: 'pasta de maní',
  allergen: 'mani',
  source: 'profile',
};
const okResponse: AdaptResponse = {
  status: 'ok',
  original,
  adapted,
  changes: [],
  provider: 'remoto',
  latencyMs: 900,
};

function Screen() {
  useFocusNavigation();
  return (
    <div>
      <main tabIndex={-1}>
        <AdaptationPanel recipe={original} />
      </main>
    </div>
  );
}

let container: HTMLDivElement;
let root: Root;

const button = (label: string) =>
  [...container.querySelectorAll('button')].find((b) => b.textContent?.includes(label));

async function adaptWith(response: AdaptResponse) {
  mocks.adapt.mockResolvedValueOnce(response);
  await act(async () => root.render(<Screen />));
  await act(async () => button('Adaptar con IA')!.click());
}

const emit = (command: Parameters<typeof commandBus.emit>[0], channel: 'gesture' | 'voice') =>
  act(async () => void commandBus.emit(command, channel));

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('navegación por foco sobre el panel de adaptación (CA-06.2)', () => {
  it('con la adaptación segura, el pulgar arriba elige "Usar adaptada"', async () => {
    await adaptWith(okResponse);
    await emit({ type: 'confirm' }, 'gesture');
    expect(mocks.setAdaptedRecipe).toHaveBeenCalledTimes(1);
  });

  it('con la advertencia, el pulgar arriba sobre "Confirmo, usar igual" no la aplica y "confirmo" por voz la aplica una sola vez', async () => {
    await adaptWith({ ...okResponse, status: 'blocked', findings: [finding] });
    expect(document.activeElement).toBe(button('Usar original'));

    await emit({ type: 'previous' }, 'gesture');
    expect(document.activeElement).toBe(button('Confirmo, usar igual'));
    await emit({ type: 'confirm' }, 'gesture');
    expect(mocks.setAdaptedRecipe).not.toHaveBeenCalled();

    await emit({ type: 'confirm' }, 'voice');
    expect(mocks.setAdaptedRecipe).toHaveBeenCalledTimes(1);
  });
});
