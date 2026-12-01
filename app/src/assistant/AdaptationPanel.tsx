// Adaptación de la receta con el asistente según el perfil (RF-05). Muestra qué cambió y por
// qué (CA-05.1) y deja elegir entre la versión adaptada y la original (CA-05.2). Si el
// validador local encontró un alérgeno, solo se continúa con una confirmación explícita:
// el botón dedicado o la voz, nunca un gesto genérico (RF-07, CA-06.2). Si el asistente no
// está disponible se informa, la receta original sigue intacta y se ofrecen los sustitutos del
// recetario, que se calculan en el dispositivo y se validan igual (RF-10). Todo se maneja sin
// tocar la pantalla (RF-24): "adapta la receta" inicia, "cancelar" usa la original y el foco
// queda en la opción segura para que la navegación por foco la elija con un gesto.

import { useEffect, useRef, useState } from 'react';
import {
  ALLERGEN_LABELS,
  applySafeSubstitutions,
  type AdaptResponse,
  type AllergenFinding,
  type DietaryConstraints,
  type Recipe,
  type RecipeChange,
} from '@chef/shared';
import { assistantClient } from '../core/assistantClient';
import { PublishRecipeButton } from '../community';
import { useCommands } from '../core/commandBus';
import { clearAdaptedRecipe, setAdaptedRecipe, useRecipe } from '../core/recipes';
import { output, useProfile } from '../core/services';
import { Button, Notice } from '../ui';
import styles from './assistant.module.css';

type AdaptedResponse = Exclude<AdaptResponse, { status: 'unavailable' }>;

// Lo que necesita la vista antes/después, venga del asistente o de los sustitutos del recetario.
type Proposal = Pick<AdaptedResponse, 'adapted' | 'changes'> &
  ({ status: 'ok' } | { status: 'blocked'; findings: AllergenFinding[] });

type PanelState =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'unavailable'; message: string }
  | { phase: 'result'; response: Proposal; fromRecipe: boolean };

function describeFinding(finding: AllergenFinding): string {
  const allergen = ALLERGEN_LABELS[finding.allergen];
  const owner = finding.source === 'diner' && finding.diner ? ` (para ${finding.diner})` : '';
  // Los hallazgos en pasos usan el id "step-<n>" y el nombre es el término encontrado.
  const step = /^step-(\d+)$/.exec(finding.ingredientId);
  const where = step
    ? `el paso ${step[1]} menciona «${finding.ingredientName}»`
    : `«${finding.ingredientName}»`;
  return `${allergen}${owner}: ${where}`;
}

function ChangeLine({ change }: { change: RecipeChange }) {
  const label =
    change.kind === 'step'
      ? `Paso ${change.target ?? ''}`.trim()
      : change.kind === 'servings'
        ? 'Porciones'
        : null;
  return (
    <li className={styles.change}>
      {label && <span className={styles.label}>{label}: </span>}
      <span className={styles.before}>{change.before}</span> →{' '}
      <span className={styles.after}>{change.after}</span>
      <span className={styles.reason}>{change.reason}</span>
    </li>
  );
}

// `servings` son las porciones pedidas; si falta, el asistente conserva las de la receta (CA-04.2).
export function AdaptationPanel({ recipe, servings }: { recipe: Recipe; servings?: number }) {
  const profile = useProfile();
  const { isAdapted } = useRecipe(recipe.id);
  const [state, setState] = useState<PanelState>({ phase: 'idle' });
  // La adaptación que la persona ya eligió usar: es la que puede publicar en la Comunidad.
  const [applied, setApplied] = useState<Proposal | null>(null);
  // Evita dos pedidos si "adapta la receta" llega dos veces antes de que se pinte "Pensando…".
  const requesting = useRef(false);
  const actions = useRef<HTMLDivElement>(null);

  const blocked =
    state.phase === 'result' && state.response.status === 'blocked' ? state.response : null;

  const constraints: DietaryConstraints = {
    allergies: profile.explicit.allergies,
    dinerRestrictions: profile.explicit.dinerRestrictions,
    diet: profile.explicit.diet,
  };

  // RF-10: sin asistente, los sustitutos del recetario cuyo motivo coincide con el perfil.
  const recipeSubstitutions =
    state.phase === 'unavailable' ? applySafeSubstitutions(recipe, constraints) : null;

  async function adapt() {
    if (requesting.current) return;
    requesting.current = true;
    // "Pensando…" se pinta antes de esperar la respuesta (RNF-03).
    setState({ phase: 'loading' });
    output.announce({ text: 'Pensando…', kind: 'info' });
    const response = await assistantClient
      .adapt({
        recipeId: recipe.id,
        constraints,
        pantry: profile.pantry,
        skillLevel: profile.skillLevel,
        ...(servings && { servings }),
      })
      .finally(() => {
        requesting.current = false;
      });
    if (response.status === 'unavailable') {
      output.announce({ text: response.message, kind: 'info' });
      setState({ phase: 'unavailable', message: response.message });
      return;
    }
    show(response, false);
  }

  function showRecipeSubstitutions() {
    if (!recipeSubstitutions) return;
    const { adapted, changes, findings } = recipeSubstitutions;
    show(
      findings.length > 0
        ? { status: 'blocked', adapted, changes, findings }
        : { status: 'ok', adapted, changes },
      true,
    );
  }

  function show(response: Proposal, fromRecipe: boolean) {
    if (response.status === 'blocked') {
      const found = response.findings.map(describeFinding).join('. ');
      output.announce({
        text: `Atención: la receta adaptada todavía contiene un alérgeno. ${found}. Di «confirmo» si quieres usarla igual o «usar original» para descartarla.`,
        short: 'Atención: la receta adaptada contiene un alérgeno.',
        kind: 'alert',
      });
    } else {
      output.announce({
        text: `Propuse ${response.changes.length} cambios a la receta. Di «usar adaptada» o «usar original».`,
        kind: 'info',
      });
    }
    setState({ phase: 'result', response, fromRecipe });
  }

  function applyAdapted(response: Proposal) {
    setAdaptedRecipe(response.adapted);
    setApplied(response);
    output.announce({ text: 'Usaré la receta adaptada.', kind: 'success' });
    setState({ phase: 'idle' });
  }

  function applyOriginal() {
    clearAdaptedRecipe(recipe.id);
    setApplied(null);
    output.announce({ text: 'Usaré la receta original.', kind: 'info' });
    setState({ phase: 'idle' });
  }

  // Con una advertencia pendiente, solo la voz confirma (CA-06.2): un gesto genérico como el
  // pulgar arriba, el toque o el teclado se ignoran aunque sean el mismo comando. "Usar
  // adaptada" sin advertencia no se atiende aquí: la elige la navegación por foco con `confirm`.
  useCommands((event) => {
    const { command, channel } = event;
    if (command.type === 'adapt') void adapt();
    else if (command.type === 'cancel' && state.phase === 'result') applyOriginal();
    else if (blocked && command.type === 'confirm' && channel === 'voice') applyAdapted(blocked);
  });

  const result = state.phase === 'result' ? state.response : null;

  // El foco empieza en la opción segura: con advertencia, descartar; sin ella, usar la adaptada.
  useEffect(() => {
    if (result)
      actions.current?.querySelector<HTMLButtonElement>('button:not([data-nav-confirm])')?.focus();
  }, [result]);

  return (
    <section aria-label="Adaptar con IA" className={styles.panel}>
      <Button
        variant="secondary"
        block
        icon="sparkles"
        disabled={state.phase === 'loading'}
        onClick={adapt}
      >
        Adaptar con IA a mi perfil
      </Button>

      {state.phase === 'loading' && <Notice role="status">Pensando…</Notice>}
      {state.phase === 'unavailable' && <Notice role="status">{state.message}</Notice>}
      {recipeSubstitutions && (
        <Button variant="secondary" block onClick={showRecipeSubstitutions}>
          Ver sustituciones del recetario
        </Button>
      )}

      {isAdapted && !result && (
        <>
          <Notice role="status">Estás usando la versión adaptada.</Notice>
          <Button variant="ghost" block onClick={applyOriginal}>
            Usar original
          </Button>
        </>
      )}

      {/* La receta conserva el id original: el servidor lo exige al publicar (RF-34). */}
      {!result && applied && (
        <PublishRecipeButton recipe={applied.adapted} changes={applied.changes} />
      )}

      {result && (
        <>
          {state.phase === 'result' && state.fromRecipe && (
            <Notice>Sustituciones del recetario, sin asistente.</Notice>
          )}
          {result.changes.length > 0 ? (
            <ul className={styles.changes} aria-label="Cambios propuestos">
              {result.changes.map((change, i) => (
                <ChangeLine key={`${change.kind}-${change.target ?? i}`} change={change} />
              ))}
            </ul>
          ) : (
            <Notice role="status">La receta ya se ajusta a tu perfil, no hubo cambios.</Notice>
          )}

          {blocked && (
            <div role="alert" className={styles.warning}>
              <p className={styles.warningTitle}>La receta adaptada contiene un alérgeno</p>
              <ul className={styles.warningList}>
                {blocked.findings.map((finding) => (
                  <li key={`${finding.ingredientId}-${finding.allergen}-${finding.diner ?? ''}`}>
                    {describeFinding(finding)}
                  </li>
                ))}
              </ul>
              <p>Para usarla igual di «confirmo» o pulsa el botón.</p>
            </div>
          )}

          <div className={styles.actions} ref={actions}>
            {blocked ? (
              <Button block data-nav-confirm="voice-only" onClick={() => applyAdapted(blocked)}>
                Confirmo, usar igual
              </Button>
            ) : (
              <Button block onClick={() => applyAdapted(result)}>
                Usar adaptada
              </Button>
            )}
            <Button variant="secondary" block onClick={applyOriginal}>
              Usar original
            </Button>
          </div>

          {result.status === 'ok' && (
            <PublishRecipeButton recipe={result.adapted} changes={result.changes} />
          )}
        </>
      )}
    </section>
  );
}
