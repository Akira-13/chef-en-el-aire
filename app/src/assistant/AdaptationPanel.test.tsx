import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ASSISTANT_UNAVAILABLE_MESSAGE,
  findAllergens,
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
  allergies: ['mani'],
  publishButton: vi.fn(),
  isAdapted: false,
}));

vi.mock('../core/assistantClient', () => ({ assistantClient: { adapt: mocks.adapt } }));
vi.mock('../core/services', () => ({
  output: { announce: mocks.announce },
  useProfile: () => ({
    skillLevel: 'novato',
    pantry: [],
    explicit: { allergies: mocks.allergies, dinerRestrictions: [], diet: 'omnivora' },
  }),
}));
vi.mock('../core/recipes', () => ({
  setAdaptedRecipe: mocks.setAdaptedRecipe,
  clearAdaptedRecipe: mocks.clearAdaptedRecipe,
  useRecipe: () => ({ isAdapted: mocks.isAdapted }),
}));

vi.mock('../community', () => ({
  PublishRecipeButton: (props: { recipe: Recipe; changes: unknown[] }) => {
    mocks.publishButton(props);
    return <button type="button">Publicar en la Comunidad</button>;
  },
}));

import { AdaptationPanel } from './AdaptationPanel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const original = toRecipes(rawRecipes as unknown as RawRecipeBook).find((r) => r.id === 'REC-008')!;
const adapted: Recipe = { ...original, name: 'Ocopa sin maní' };

const finding: AllergenFinding = {
  ingredientId: 'ING-050',
  ingredientName: 'pasta de maní',
  allergen: 'mani',
  source: 'profile',
};

const changes = [
  {
    kind: 'ingredient' as const,
    target: 'ING-053',
    before: 'leche evaporada',
    after: 'caldo + maicena',
    reason: 'intolerancia a la lactosa',
  },
];

const okResponse: AdaptResponse = {
  status: 'ok',
  original,
  adapted,
  changes,
  provider: 'remoto',
  latencyMs: 900,
};
const blockedResponse: AdaptResponse = { ...okResponse, status: 'blocked', findings: [finding] };

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.allergies = ['mani'];
  mocks.isAdapted = false;
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const button = (label: string) =>
  [...container.querySelectorAll('button')].find((b) => b.textContent?.includes(label));

async function render() {
  await act(async () => root.render(<AdaptationPanel recipe={original} />));
}

async function request(response: AdaptResponse) {
  mocks.adapt.mockResolvedValueOnce(response);
  await render();
  await act(async () => button('Adaptar con IA')!.click());
}

describe('AdaptationPanel', () => {
  it('muestra "Pensando…" de inmediato al pedir la adaptación (RNF-03)', async () => {
    let resolve!: (response: AdaptResponse) => void;
    mocks.adapt.mockReturnValueOnce(new Promise<AdaptResponse>((r) => (resolve = r)));
    await render();
    await act(async () => button('Adaptar con IA')!.click());
    expect(container.textContent).toContain('Pensando…');
    expect(button('Adaptar con IA')!.disabled).toBe(true);
    await act(async () => resolve(okResponse));
    expect(container.textContent).not.toContain('Pensando…');
  });

  it('envía el perfil actual al pedir la adaptación (RF-05)', async () => {
    await request(okResponse);
    expect(mocks.adapt).toHaveBeenCalledWith({
      recipeId: 'REC-008',
      constraints: { allergies: ['mani'], dinerRestrictions: [], diet: 'omnivora' },
      pantry: [],
      skillLevel: 'novato',
    });
  });

  it('envía las porciones pedidas al adaptar (CA-04.2)', async () => {
    mocks.adapt.mockResolvedValueOnce(okResponse);
    await act(async () => root.render(<AdaptationPanel recipe={original} servings={2} />));
    await act(async () => button('Adaptar con IA')!.click());
    expect(mocks.adapt).toHaveBeenCalledWith(expect.objectContaining({ servings: 2 }));
  });

  it('sin porciones pedidas, el pedido no lleva `servings` (CA-04.2)', async () => {
    await request(okResponse);
    expect(mocks.adapt.mock.calls[0][0]).not.toHaveProperty('servings');
  });

  it('lista cada cambio con el antes, el después y el motivo (CA-05.1)', async () => {
    await request(okResponse);
    const text = container.textContent ?? '';
    expect(text).toContain('leche evaporada');
    expect(text).toContain('caldo + maicena');
    expect(text).toContain('intolerancia a la lactosa');
  });

  it('"Usar adaptada" aplica la versión adaptada (CA-05.2)', async () => {
    await request(okResponse);
    await act(async () => button('Usar adaptada')!.click());
    expect(mocks.setAdaptedRecipe).toHaveBeenCalledWith(adapted);
  });

  it('"Usar original" descarta la adaptación y deja la receta original (CA-05.2)', async () => {
    await request(okResponse);
    await act(async () => button('Usar original')!.click());
    expect(mocks.clearAdaptedRecipe).toHaveBeenCalledWith('REC-008');
    expect(mocks.setAdaptedRecipe).not.toHaveBeenCalled();
  });

  it('si el asistente no está disponible, avisa y no toca la receta (RF-10)', async () => {
    await request({ status: 'unavailable', message: ASSISTANT_UNAVAILABLE_MESSAGE });
    expect(container.textContent).toContain(ASSISTANT_UNAVAILABLE_MESSAGE);
    expect(button('Usar adaptada')).toBeUndefined();
    expect(mocks.setAdaptedRecipe).not.toHaveBeenCalled();
    expect(mocks.clearAdaptedRecipe).not.toHaveBeenCalled();
    // La receta original sigue usable: se puede volver a pedir.
    expect(button('Adaptar con IA')!.disabled).toBe(false);
  });
});

describe('AdaptationPanel bloqueada por alérgeno', () => {
  it('advierte el ingrediente y el alérgeno, y lo anuncia (CA-06.2)', async () => {
    await request(blockedResponse);
    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('maní');
    expect(alert?.textContent).toContain('pasta de maní');
    expect(mocks.announce).toHaveBeenCalledWith(expect.objectContaining({ kind: 'alert' }));
  });

  it('no ofrece "Usar adaptada" sin confirmación explícita (CA-06.2)', async () => {
    await request(blockedResponse);
    expect(button('Usar adaptada')).toBeUndefined();
    expect(button('Confirmo, usar igual')).toBeDefined();
  });

  it('el botón "Confirmo, usar igual" aplica la receta (CA-06.2)', async () => {
    await request(blockedResponse);
    await act(async () => button('Confirmo, usar igual')!.click());
    expect(mocks.setAdaptedRecipe).toHaveBeenCalledWith(adapted);
  });

  it('un "confirmo" por voz aplica la receta (CA-06.2)', async () => {
    await request(blockedResponse);
    await act(async () => void commandBus.emit({ type: 'confirm' }, 'voice'));
    expect(mocks.setAdaptedRecipe).toHaveBeenCalledWith(adapted);
  });

  it('un "confirmar" por gesto, toque o teclado NO aplica la receta (CA-06.2)', async () => {
    await request(blockedResponse);
    await act(async () => {
      commandBus.emit({ type: 'confirm' }, 'gesture');
      commandBus.emit({ type: 'confirm' }, 'touch');
      commandBus.emit({ type: 'confirm' }, 'keyboard');
    });
    expect(mocks.setAdaptedRecipe).not.toHaveBeenCalled();
  });

  it('otros comandos por voz no confirman (CA-06.2)', async () => {
    await request(blockedResponse);
    await act(async () => void commandBus.emit({ type: 'next' }, 'voice'));
    expect(mocks.setAdaptedRecipe).not.toHaveBeenCalled();
  });

  it('un "confirmo" por voz sin advertencia pendiente no hace nada (CA-06.2)', async () => {
    await request(okResponse);
    await act(async () => void commandBus.emit({ type: 'confirm' }, 'voice'));
    expect(mocks.setAdaptedRecipe).not.toHaveBeenCalled();
  });

  it('"Usar original" sigue disponible y descarta la adaptación (CA-05.2)', async () => {
    await request(blockedResponse);
    await act(async () => button('Usar original')!.click());
    expect(mocks.clearAdaptedRecipe).toHaveBeenCalledWith('REC-008');
    expect(mocks.setAdaptedRecipe).not.toHaveBeenCalled();
  });
});

describe('AdaptationPanel sin asistente: sustituciones del recetario', () => {
  const unavailable: AdaptResponse = {
    status: 'unavailable',
    message: ASSISTANT_UNAVAILABLE_MESSAGE,
  };
  const OFFER = 'Ver sustituciones del recetario';

  it('con el asistente no disponible ofrece los reemplazos del recetario (RF-10)', async () => {
    await render();
    expect(button(OFFER)).toBeUndefined();
    await request(unavailable);
    expect(container.textContent).toContain(ASSISTANT_UNAVAILABLE_MESSAGE);
    expect(button(OFFER)).toBeDefined();
    expect(mocks.setAdaptedRecipe).not.toHaveBeenCalled();
  });

  it('no ofrece nada si el recetario no tiene sustituto para el perfil (RF-10)', async () => {
    mocks.allergies = ['pescado'];
    await request(unavailable);
    expect(button(OFFER)).toBeUndefined();
  });

  it('lista los cambios sin volver a llamar al asistente y marca su origen (CA-05.1)', async () => {
    await request(unavailable);
    await act(async () => button(OFFER)!.click());
    const text = container.textContent ?? '';
    expect(text).toContain('maní tostado');
    expect(text).toContain('semillas de girasol tostadas');
    expect(text).toContain('Sin maní');
    expect(text).toContain('Sustituciones del recetario');
    expect(mocks.adapt).toHaveBeenCalledTimes(1);
  });

  it('"Usar adaptada" aplica una receta que el validador no marca (CA-05.2, RF-07)', async () => {
    await request(unavailable);
    await act(async () => button(OFFER)!.click());
    await act(async () => button('Usar adaptada')!.click());
    const applied = mocks.setAdaptedRecipe.mock.calls[0]![0] as Recipe;
    expect(applied.id).toBe('REC-008');
    expect(
      findAllergens(applied, { allergies: ['mani'], dinerRestrictions: [], diet: 'omnivora' }),
    ).toEqual([]);
  });

  it('si aún queda un alérgeno en un paso, exige la misma confirmación explícita (CA-06.2)', async () => {
    // El paso 5 nombra el huevo y el recetario solo sabe "omitir" el ingrediente.
    mocks.allergies = ['huevo'];
    await request(unavailable);
    await act(async () => button(OFFER)!.click());
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('huevo');
    expect(button('Usar adaptada')).toBeUndefined();
    await act(async () => {
      commandBus.emit({ type: 'confirm' }, 'touch');
    });
    expect(mocks.setAdaptedRecipe).not.toHaveBeenCalled();
    await act(async () => void commandBus.emit({ type: 'confirm' }, 'voice'));
    expect(mocks.setAdaptedRecipe).toHaveBeenCalledTimes(1);
  });
});

describe('AdaptationPanel publica la receta adaptada (CA-27.1)', () => {
  it('con la adaptación mostrada ofrece publicarla con sus cambios y el id original', async () => {
    await request(okResponse);
    expect(button('Publicar en la Comunidad')).toBeDefined();
    expect(mocks.publishButton).toHaveBeenLastCalledWith({ recipe: adapted, changes });
    expect(mocks.publishButton.mock.calls[0][0].recipe.id).toBe(original.id);
  });

  it('tras elegir "Usar adaptada" el botón sigue disponible', async () => {
    await request(okResponse);
    await act(async () => button('Usar adaptada')!.click());
    expect(button('Publicar en la Comunidad')).toBeDefined();
  });

  it('tras confirmar una advertencia el botón aparece (CA-06.2)', async () => {
    await request(blockedResponse);
    await act(async () => button('Confirmo, usar igual')!.click());
    expect(button('Publicar en la Comunidad')).toBeDefined();
  });

  it('con una advertencia sin confirmar no se puede publicar (CA-06.2)', async () => {
    await request(blockedResponse);
    expect(button('Publicar en la Comunidad')).toBeUndefined();
  });

  it('al usar la receta original no se ofrece publicar', async () => {
    await request(okResponse);
    await act(async () => button('Usar original')!.click());
    expect(button('Publicar en la Comunidad')).toBeUndefined();
  });

  it('tras usar la adaptada y luego la original ya no se ofrece publicar', async () => {
    await request(okResponse);
    await act(async () => button('Usar adaptada')!.click());
    mocks.isAdapted = true;
    await render();
    await act(async () => button('Usar original')!.click());
    expect(button('Publicar en la Comunidad')).toBeUndefined();
  });

  it('sin haber adaptado nada no hay botón', async () => {
    await render();
    expect(button('Publicar en la Comunidad')).toBeUndefined();
  });
});

describe('AdaptationPanel por voz y gestos (RF-24)', () => {
  it('el comando "adapta la receta" inicia la adaptación igual que el botón (RF-05)', async () => {
    mocks.adapt.mockResolvedValueOnce(okResponse);
    await render();
    await act(async () => void commandBus.emit({ type: 'adapt' }, 'voice'));
    expect(mocks.adapt).toHaveBeenCalledTimes(1);
    expect(mocks.announce).toHaveBeenCalledWith(expect.objectContaining({ text: 'Pensando…' }));
    expect(container.querySelector('[aria-label="Cambios propuestos"]')).not.toBeNull();
  });

  it('pedir adaptar dos veces seguidas no repite el pedido mientras piensa', async () => {
    let resolve!: (value: AdaptResponse) => void;
    mocks.adapt.mockReturnValueOnce(new Promise<AdaptResponse>((r) => (resolve = r)));
    await render();
    await act(async () => {
      commandBus.emit({ type: 'adapt' }, 'voice');
      commandBus.emit({ type: 'adapt' }, 'voice');
    });
    expect(mocks.adapt).toHaveBeenCalledTimes(1);
    await act(async () => resolve(okResponse));
  });

  it('al mostrar el resultado anuncia qué decir después (RF-27)', async () => {
    await request(okResponse);
    expect(mocks.announce).toHaveBeenCalledWith(
      expect.objectContaining({
        text: expect.stringContaining('«usar adaptada» o «usar original»'),
      }),
    );
  });

  it('con la advertencia, el anuncio ofrece "confirmo" y "usar original" (CA-06.2)', async () => {
    await request(blockedResponse);
    const text = mocks.announce.mock.calls.map(([a]) => (a as { text: string }).text).join('\n');
    expect(text).toContain('«confirmo»');
    expect(text).toContain('«usar original»');
  });

  it('el foco queda en "Usar adaptada" para que un gesto la elija (RF-24)', async () => {
    await request(okResponse);
    expect(document.activeElement).toBe(button('Usar adaptada'));
  });

  it('con la advertencia el foco queda en "Usar original", nunca en el bloqueo (CA-06.2)', async () => {
    await request(blockedResponse);
    expect(document.activeElement).toBe(button('Usar original'));
  });

  it('"Confirmo, usar igual" solo se activa por voz para la navegación por foco (CA-06.2)', async () => {
    await request(blockedResponse);
    expect(button('Confirmo, usar igual')!.getAttribute('data-nav-confirm')).toBe('voice-only');
    expect(button('Usar original')!.hasAttribute('data-nav-confirm')).toBe(false);
  });

  it('"cancelar" con el resultado a la vista usa la receta original (CA-05.2)', async () => {
    await request(okResponse);
    await act(async () => void commandBus.emit({ type: 'cancel' }, 'voice'));
    expect(mocks.clearAdaptedRecipe).toHaveBeenCalledWith('REC-008');
    expect(mocks.setAdaptedRecipe).not.toHaveBeenCalled();
    expect(button('Usar adaptada')).toBeUndefined();
  });

  it('"cancelar" con la advertencia usa la original y no confirma el alérgeno (CA-06.2)', async () => {
    await request(blockedResponse);
    await act(async () => void commandBus.emit({ type: 'cancel' }, 'voice'));
    expect(mocks.clearAdaptedRecipe).toHaveBeenCalledWith('REC-008');
    expect(mocks.setAdaptedRecipe).not.toHaveBeenCalled();
  });

  it('"cancelar" sin resultado a la vista no hace nada', async () => {
    await render();
    await act(async () => void commandBus.emit({ type: 'cancel' }, 'voice'));
    expect(mocks.clearAdaptedRecipe).not.toHaveBeenCalled();
  });

  it('un "confirmo" por voz con la receta sin alérgenos sigue sin aplicar por su cuenta (CA-06.2)', async () => {
    await request(okResponse);
    await act(async () => void commandBus.emit({ type: 'confirm' }, 'voice'));
    expect(mocks.setAdaptedRecipe).not.toHaveBeenCalled();
  });
});
