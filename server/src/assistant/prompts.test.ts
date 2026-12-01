import { describe, expect, it } from 'vitest';
import type {
  AdaptRequest,
  AskRequest,
  DietaryConstraints,
  ExplainRequest,
  IntentRequest,
} from '@chef/shared';
import { getRecipe } from '../data/recipes';
import { buildAdaptPrompt, buildAskPrompt, buildExplainPrompt, buildIntentPrompt } from './prompts';

const recipe = getRecipe('REC-008')!;

const request: AdaptRequest = {
  recipeId: 'REC-008',
  servings: 2,
  constraints: {
    allergies: ['mani'],
    dinerRestrictions: [{ diner: 'esposo', restriction: 'leche', reason: 'lactosa' }],
    diet: 'vegetariana',
  },
  pantry: ['arroz', 'zapallo'],
  skillLevel: 'novato',
  note: 'sin huevo',
};

describe('buildAdaptPrompt', () => {
  const { system, user } = buildAdaptPrompt(recipe, request);

  it('incluye la receta en el formato de los datos (CA-04.3)', () => {
    expect(user).toContain('"ingredientes"');
    expect(user).toContain('ING-050');
    expect(user).toContain('Ocopa arequipeña');
  });

  it('incluye alergias, comensales, dieta, despensa, nivel y pedido (RF-05)', () => {
    expect(user).toContain('mani');
    expect(user).toContain('esposo');
    expect(user).toContain('leche');
    expect(user).toContain('vegetariana');
    expect(user).toContain('zapallo');
    expect(user).toContain('novato');
    expect(user).toContain('sin huevo');
    expect(user).toContain('2');
  });

  it('exige solo JSON con receta y cambios (CA-04.3)', () => {
    expect(system).toContain('SOLO');
    expect(system).toContain('JSON');
    expect(system).toContain('"receta"');
    expect(system).toContain('"cambios"');
    expect(system).toContain('"tipo"');
    expect(system).toContain('"motivo"');
  });

  it('pide conservar los id y no agregar alérgenos (RF-07)', () => {
    expect(system).toMatch(/conserva.*id/i);
    expect(system).toMatch(/nunca.*alérgenos/i);
    expect(system).toMatch(/unidades caseras/i);
  });

  it('pide que nombre y descripción no mencionen alérgenos ni ingredientes quitados (RNF-06)', () => {
    expect(system).toMatch(/"nombre" y "descripcion"/);
    expect(system).toMatch(/no mencionen.*ingredientes.*alérgeno/is);
  });

  it('no inventa restricciones cuando no hay (RF-05)', () => {
    const { user: plain } = buildAdaptPrompt(recipe, {
      ...request,
      constraints: { allergies: [], dinerRestrictions: [], diet: 'omnivora' },
      pantry: [],
      note: undefined,
    });
    expect(plain).toContain('ninguna');
  });
});

const step = recipe.steps[3]!;

const askRequest: AskRequest = {
  recipeId: 'REC-008',
  stepNumber: step.number,
  question: '¿Cuánto debo dejar hervir las papas?',
  skillLevel: 'novato',
};

const constraints: DietaryConstraints = {
  allergies: ['mani'],
  dinerRestrictions: [{ diner: 'esposo', restriction: 'leche', reason: 'lactosa' }],
  diet: 'omnivora',
};

describe('buildAskPrompt', () => {
  it('incluye la receta, el paso actual y la pregunta (CA-07.1)', () => {
    const { user } = buildAskPrompt(recipe, step, askRequest);
    expect(user).toContain('Ocopa arequipeña');
    expect(user).toContain(`Paso ${step.number}`);
    expect(user).toContain(step.text);
    expect(user).toContain('¿Cuánto debo dejar hervir las papas?');
  });

  it('pide un JSON con respuesta y mas_detalle, de 2 frases como máximo (CA-07.1)', () => {
    const { system } = buildAskPrompt(recipe, step, askRequest);
    expect(system).toContain('SOLO');
    expect(system).toContain('"respuesta"');
    expect(system).toContain('"mas_detalle"');
    expect(system).toMatch(/2 frases/);
  });

  it('para un novato usa un tono tranquilizador y explicativo (RF-41, CA-33.1)', () => {
    const { system } = buildAskPrompt(recipe, step, { ...askRequest, skillLevel: 'novato' });
    expect(system).toMatch(/tranquilizador/i);
    expect(system).toMatch(/explica/i);
    expect(system).not.toMatch(/UNA sola frase/);
  });

  it('para un avanzado responde en una sola frase, directa (RF-41, CA-33.1)', () => {
    const { system } = buildAskPrompt(recipe, step, { ...askRequest, skillLevel: 'avanzado' });
    expect(system).toMatch(/UNA sola frase/);
    expect(system).toMatch(/directa/i);
    expect(system).not.toMatch(/tranquilizador/i);
  });

  it('incluye el tono del perfil y el sentimiento declarado (RF-41, RF-42)', () => {
    const { user } = buildAskPrompt(recipe, step, {
      ...askRequest,
      tone: 'cordial y directo',
      feeling: 'nervous',
    });
    expect(user).toContain('cordial y directo');
    expect(user).toMatch(/nervios/i);
  });

  it('prohíbe sugerir alérgenos del usuario y de sus comensales (RF-07)', () => {
    const request: AskRequest = { ...askRequest, constraints };
    const { system, user } = buildAskPrompt(recipe, step, request);
    expect(system).toMatch(/nunca.*(sugieras|recomiendes).*alérgenos/is);
    expect(user).toContain('maní');
    expect(user).toContain('esposo');
    expect(user).toContain('leche');
  });
});

describe('buildExplainPrompt', () => {
  const explainRequest: ExplainRequest = {
    recipeId: 'REC-008',
    stepNumber: step.number,
    skillLevel: 'novato',
  };

  it('pide explicación y pista_listo en JSON para el paso (CA-10.2)', () => {
    const { system, user } = buildExplainPrompt(recipe, step, explainRequest);
    expect(system).toContain('"explicacion"');
    expect(system).toContain('"pista_listo"');
    expect(user).toContain(step.text);
  });

  it('ajusta el tono al nivel: novato explicativo, avanzado breve (RF-41, CA-33.1)', () => {
    const novice = buildExplainPrompt(recipe, step, explainRequest).system;
    const advanced = buildExplainPrompt(recipe, step, {
      ...explainRequest,
      skillLevel: 'avanzado',
    }).system;
    expect(novice).toMatch(/tranquilizador/i);
    expect(advanced).toMatch(/UNA sola frase/);
  });

  it('incluye las restricciones para no sugerir alérgenos (RF-07)', () => {
    const request: ExplainRequest = { ...explainRequest, constraints };
    const { user } = buildExplainPrompt(recipe, step, request);
    expect(user).toContain('maní');
  });
});

describe('buildIntentPrompt', () => {
  const intent: IntentRequest = {
    text: 'llévame a mi perfil',
    screen: 'home',
    allowed: ['openProfile', 'openRecipe', 'confirm', 'goHome'],
  };
  const { system, user } = buildIntentPrompt(intent);

  it('pide solo JSON con la clave "comando" o null (RF-24)', () => {
    expect(system).toContain('"comando"');
    expect(system).toContain('null');
    expect(system).toContain('SOLO');
  });

  it('lista cada comando permitido con su descripción', () => {
    expect(user).toContain('openProfile');
    expect(user).toContain('abre mi perfil');
    expect(user).toContain('openRecipe');
    expect(user).toContain('Pantalla: home');
    expect(user).toContain('llévame a mi perfil');
  });

  it('nunca ofrece confirm al modelo, aunque esté permitido (CA-06.2)', () => {
    expect(user).not.toContain('confirmo');
    expect(user).not.toMatch(/\bconfirm\b/);
  });

  it('incluye el paso si lo hay', () => {
    const withStep = buildIntentPrompt({ ...intent, screen: 'cooking', stepNumber: 3 });
    expect(withStep.user).toContain('Paso actual: 3');
  });

  it('lista las sugerencias del Inicio en orden para resolver "la de pollo" (HU-01)', () => {
    const withSuggestions = buildIntentPrompt({
      ...intent,
      text: 'la de pollo',
      suggestions: ['Lomo saltado', 'Ají de gallina', 'Ocopa'],
    });
    expect(withSuggestions.user).toContain('1. Lomo saltado');
    expect(withSuggestions.user).toContain('2. Ají de gallina');
    expect(withSuggestions.user).toContain('3. Ocopa');
    expect(withSuggestions.user).toContain('"position"');
  });

  it('sin sugerencias no menciona la lista', () => {
    expect(user).not.toContain('Sugerencias');
  });
});
