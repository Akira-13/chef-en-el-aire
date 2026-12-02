import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import rawRecipes from '../../../datos/recetas.json';
import rawProfiles from '../../../datos/perfiles.json';
import {
  toProfile,
  toRecipes,
  type Profile,
  type RawProfileBook,
  type RawRecipeBook,
} from '@chef/shared';
import { commandBus } from '../core/commandBus';

const recipes = toRecipes(rawRecipes as unknown as RawRecipeBook);
const recipe = recipes.find((r) => r.id === 'REC-001')!;
const profiles = (rawProfiles as unknown as RawProfileBook).perfiles.map(toProfile);
const clean: Profile = {
  ...profiles[0]!,
  explicit: { ...profiles[0]!.explicit, allergies: [], dinerRestrictions: [] },
  pantry: ['cebolla roja', 'huevo duro'],
};
const allergic: Profile = {
  ...clean,
  explicit: { ...clean.explicit, allergies: ['leche', 'gluten'] },
};

const mocks = vi.hoisted(() => ({ profile: undefined as unknown as Profile, announce: vi.fn() }));

vi.mock('../core/services', () => ({
  output: { announce: mocks.announce, cue: vi.fn() },
  profileService: { recordEvent: vi.fn(), update: vi.fn() },
  useProfile: () => mocks.profile,
}));
vi.mock('../core/recipes', () => ({
  useRecipe: () => ({ status: 'ready', recipe, isAdapted: false }),
  setAdaptedRecipe: vi.fn(),
}));
vi.mock('../assistant/AdaptationPanel', () => ({
  AdaptationPanel: () => <section aria-label="Adaptar con IA" />,
}));
vi.mock('../personalization/SubstitutionHints', () => ({ SubstitutionHints: () => null }));
vi.mock('../personalization/useVoiceSubstitution', () => ({ useVoiceSubstitution: () => {} }));

import { RecipeScreen } from './RecipeScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

async function mount(profile: Profile) {
  mocks.profile = profile;
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/receta/REC-001']}>
        <Routes>
          <Route path="/receta/:recipeId" element={<RecipeScreen />} />
          <Route path="/cocinar/:recipeId" element={<p>En la cocina</p>} />
        </Routes>
      </MemoryRouter>,
    );
  });
}

const button = (name: string) =>
  [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('RecipeScreen', () => {
  it('cuenta los ingredientes que tengo en la despensa (RF-03)', async () => {
    await mount(clean);
    expect(container.textContent).toContain(`2 de ${recipe.ingredients.length} listos`);
  });

  it('sin alérgenos ofrece empezar a cocinar y no pide confirmar (RF-07)', async () => {
    await mount(clean);
    expect(container.querySelector('#allergen-title')).toBeNull();
    expect(button('Empezar a cocinar')).toBeDefined();
    expect(button('Confirmo, cocinar igual')).toBeUndefined();
  });

  it('con alérgenos muestra el aviso y el pie pide confirmar (CA-06.2)', async () => {
    await mount(allergic);
    expect(container.querySelector('#allergen-title')?.textContent).toContain('Cuidado');
    expect(container.textContent).toContain('También puedes decir «confirmo»');
    expect(button('Empezar a cocinar')).toBeUndefined();
    await act(async () => button('Confirmo, cocinar igual')?.click());
    expect(button('Empezar a cocinar')).toBeDefined();
  });

  it('por voz "confirmo" levanta el bloqueo, pero un gesto no (CA-06.2)', async () => {
    await mount(allergic);
    await act(async () => void commandBus.emit({ type: 'confirm' }, 'gesture'));
    expect(button('Confirmo, cocinar igual')).toBeDefined();
    await act(async () => void commandBus.emit({ type: 'confirm' }, 'voice'));
    expect(button('Empezar a cocinar')).toBeDefined();
  });

  it('"empieza a cocinar" abre la cocina cuando no hay bloqueo (RF-14)', async () => {
    await mount(clean);
    await act(async () => void commandBus.emit({ type: 'startCooking' }, 'voice'));
    expect(container.textContent).toContain('En la cocina');
  });

  it('"empieza a cocinar" con un alérgeno sin confirmar no abre y lo dice (CA-06.2)', async () => {
    await mount(allergic);
    await act(async () => void commandBus.emit({ type: 'startCooking' }, 'gesture'));
    expect(container.textContent).not.toContain('En la cocina');
    expect(mocks.announce).toHaveBeenCalledWith({
      text: 'Antes de cocinar confirma el alérgeno: di «confirmo».',
      kind: 'info',
    });
  });

  it('el pulgar arriba sobre "Confirmo, cocinar igual" no desbloquea; "confirmo" por voz sí (CA-06.2)', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    await mount(allergic);
    const confirmButton = button('Confirmo, cocinar igual')!;
    expect(confirmButton.getAttribute('data-nav-confirm')).toBe('voice-only');
    // Anterior desde el inicio cae en el último control: el botón del pie.
    await act(async () => void commandBus.emit({ type: 'previous' }, 'gesture'));
    expect(document.activeElement).toBe(confirmButton);
    await act(async () => void commandBus.emit({ type: 'confirm' }, 'gesture'));
    expect(button('Confirmo, cocinar igual')).toBeDefined();
    await act(async () => void commandBus.emit({ type: 'confirm' }, 'voice'));
    expect(button('Empezar a cocinar')).toBeDefined();
  });

  it('el panel de adaptación se descarga aparte y aparece al terminar (RNF-10)', async () => {
    await mount(clean);
    expect(container.querySelector('[aria-label="Adaptar con IA"]')).not.toBeNull();
    expect(container.querySelector('[role="status"]')?.textContent).not.toBe('Cargando…');
  });
});
