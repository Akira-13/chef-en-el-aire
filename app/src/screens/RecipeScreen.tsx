// Detalle de receta: ingredientes frente a la despensa, adaptación con IA y entrada al modo
// cocina (RF-03, RF-05, RF-06). Si la receta tiene un alérgeno del perfil o de un comensal, no
// se puede empezar sin una confirmación explícita (RF-07, CA-06.2).

import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ALLERGEN_LABELS, findAllergens, type AllergenFinding } from '@chef/shared';
import { clearCookingSession, useCookingSession } from '../cooking/session';
import { MAX_SERVINGS, MIN_SERVINGS, clampServings, useServings } from '../cooking/servings';
import { useCommands } from '../core/commandBus';
import { enterScreen } from '../core/commandContext';
import { useRecipe } from '../core/recipes';
import { output, useProfile } from '../core/services';
import { pantryStatus, type IngredientStatus } from '../personalization';
import { SubstitutionHints } from '../personalization/SubstitutionHints';
import { useVoiceSubstitution } from '../personalization/useVoiceSubstitution';
import { Button, Chip, Icon, IconButton, Screen, type IconName } from '../ui';
import { DIFFICULTY_LABELS, recipeIcon } from '../ui/labels';
import { useFocusNavigation } from '../ui/useFocusNavigation';
import styles from './recipe.module.css';
import shared from './shared.module.css';

// El panel del asistente no se necesita para pintar la receta: se descarga aparte (RNF-10).
const AdaptationPanel = lazy(() =>
  import('../assistant/AdaptationPanel').then((module) => ({ default: module.AdaptationPanel })),
);

const STATUS_LABELS: Record<IngredientStatus, string> = {
  have: 'Tengo',
  missing: 'Falta',
  substitute: 'Sustituir',
};

const STATUS_ICONS: Record<IngredientStatus, IconName> = {
  have: 'check',
  missing: 'shopping-bag',
  substitute: 'arrow-left-right',
};

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function describeFinding(finding: AllergenFinding): string {
  const who = finding.source === 'diner' ? `para ${finding.diner}` : 'para ti';
  return `${capitalize(finding.ingredientName)}: ${ALLERGEN_LABELS[finding.allergen]} (${who})`;
}

/** Control de − y + para cambiar las porciones (RF-05); cada botón mide al menos 44 px. */
function ServingsStepper({
  servings,
  onChange,
}: {
  servings: number;
  onChange: (servings: number) => void;
}) {
  return (
    <div role="group" aria-label="Porciones" className={styles.servings}>
      <IconButton
        aria-label="Quitar una porción"
        icon="minus"
        className={styles.stepButton}
        disabled={servings <= MIN_SERVINGS}
        onClick={() => onChange(servings - 1)}
      />
      <span className={styles.servingsText}>
        {servings} {servings === 1 ? 'porción' : 'porciones'}
      </span>
      <IconButton
        aria-label="Añadir una porción"
        icon="plus"
        className={styles.stepButton}
        disabled={servings >= MAX_SERVINGS}
        onClick={() => onChange(servings + 1)}
      />
    </div>
  );
}

export function RecipeScreen() {
  const { recipeId } = useParams();
  const navigate = useNavigate();
  const profile = useProfile();
  const { status, recipe, isAdapted } = useRecipe(recipeId);
  const scaling = useServings(recipeId, recipe, isAdapted);
  const session = useCookingSession();
  const [riskAccepted, setRiskAccepted] = useState(false);
  useVoiceSubstitution(recipe);
  // `siguiente`, `anterior` y `confirmo` recorren y activan los controles de la receta (RF-14).
  useFocusNavigation();

  // Cambia las porciones desde el control o por voz; el anuncio lo oyen también quienes no ven la pantalla.
  function changeServings(requested: number) {
    const target = clampServings(requested);
    if (scaling.servings === undefined || target === scaling.servings) return;
    const applied = scaling.setServings(target);
    if (applied === undefined) return;
    output.announce({
      text: `Ahora para ${applied} ${applied === 1 ? 'porción' : 'porciones'}`,
      kind: 'info',
    });
  }

  const resumeStep = session.recipeId === recipeId ? session.stepIndex : 0;
  const warnings = recipe ? findAllergens(recipe, profile.explicit).map(describeFinding) : [];
  const warningText = warnings.join('. ');
  const blocked = warnings.length > 0 && !riskAccepted;

  useEffect(() => enterScreen('recipe', { recipeId }), [recipeId]);

  useEffect(() => {
    if (warningText) {
      output.announce({ text: `Cuidado, esta receta contiene: ${warningText}.`, kind: 'alert' });
    }
  }, [warningText]);

  // Por voz solo vale decir "confirmo": un gesto genérico no alcanza (CA-06.2). "Empieza a
  // cocinar" respeta el mismo bloqueo: no abre la cocina con un alérgeno sin confirmar.
  useCommands(({ command, channel }) => {
    if (command.type === 'startCooking' && recipe) {
      if (blocked) {
        output.announce({
          text: 'Antes de cocinar confirma el alérgeno: di «confirmo».',
          kind: 'info',
        });
      } else navigate(`/cocinar/${recipe.id}`);
    }
    if (blocked && command.type === 'confirm' && channel === 'voice') setRiskAccepted(true);
    if (command.type === 'setServings') changeServings(command.servings);
  });

  if (!recipe) {
    return (
      <Screen title="Receta">
        <h1 className="visually-hidden">Receta</h1>
        <p role={status === 'loading' ? 'status' : 'alert'}>
          {status === 'loading' ? 'Cargando receta…' : 'No encontré esta receta.'}
        </p>
        <Link to="/">Volver al inicio</Link>
      </Screen>
    );
  }

  const statusById = pantryStatus(recipe, profile);
  const readyCount = Object.values(statusById).filter((state) => state === 'have').length;

  return (
    <Screen
      title={recipe.name}
      header={<IconButton aria-label="Volver" icon="arrow-left" onClick={() => navigate(-1)} />}
      fixed
      footer={
        blocked ? (
          <Button
            variant="secondary"
            size="lg"
            block
            data-nav-confirm="voice-only"
            onClick={() => setRiskAccepted(true)}
          >
            Confirmo, cocinar igual
          </Button>
        ) : (
          <>
            <Button
              size="lg"
              block
              icon="cooking-pot"
              onClick={() => navigate(`/cocinar/${recipe.id}`)}
            >
              {resumeStep > 0 ? `Seguir en el paso ${resumeStep + 1}` : 'Empezar a cocinar'}
            </Button>
            {resumeStep > 0 && (
              <Button
                variant="ghost"
                block
                onClick={() => {
                  clearCookingSession();
                  navigate(`/cocinar/${recipe.id}`);
                }}
              >
                Empezar de nuevo
              </Button>
            )}
          </>
        )
      }
    >
      <div className={styles.cover}>
        <Icon name={recipeIcon(recipe.id)} size={72} />
        <ul className={styles.coverChips} aria-label="Datos de la receta">
          <li>
            <Icon name="clock" size={18} />
            {recipe.totalMinutes} min
          </li>
          <li>
            <Icon name="utensils" size={18} />
            {recipe.servings} {recipe.servings === 1 ? 'porción' : 'porciones'}
          </li>
          <li>
            <Icon name="flame" size={18} />
            {capitalize(DIFFICULTY_LABELS[recipe.difficulty])}
          </li>
        </ul>
      </div>

      <h1 className={styles.title}>{recipe.name}</h1>
      {(scaling.scaledOnly || isAdapted) && (
        <Chip tone="have" className={styles.versionChip}>
          {scaling.scaledOnly ? `Para ${recipe.servings} porciones` : 'Receta adaptada'}
        </Chip>
      )}

      <ServingsStepper servings={recipe.servings} onChange={changeServings} />

      {warnings.length > 0 && (
        <section className={styles.allergenWarning} aria-labelledby="allergen-title">
          <h2 id="allergen-title" className={styles.allergenTitle}>
            <Icon name="triangle-alert" size={22} />
            Cuidado: contiene alérgenos de tu perfil
          </h2>
          <ul className={styles.allergenList}>
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
          {blocked && (
            <>
              <p>Adáptala con IA o confirma que quieres cocinarla igual.</p>
              <p className={styles.voiceHint}>
                <Icon name="mic" size={16} />
                También puedes decir «confirmo».
              </p>
            </>
          )}
        </section>
      )}

      <Suspense
        fallback={
          <p role="status" className={shared.loading}>
            Cargando…
          </p>
        }
      >
        <AdaptationPanel recipe={recipe} servings={recipe.servings} />
      </Suspense>

      <div className={styles.ingredientsHeader}>
        <h2 className={shared.sectionTitle}>Ingredientes</h2>
        <Chip className={styles.readyCount}>
          {readyCount} de {recipe.ingredients.length} listos
        </Chip>
      </div>
      <ul className={styles.ingredientList}>
        {recipe.ingredients.map((ingredient) => {
          const state = statusById[ingredient.id] ?? 'missing';
          return (
            <li key={ingredient.id} className={styles.ingredient}>
              <div className={styles.ingredientText}>
                <span className={styles.ingredientName}>{capitalize(ingredient.name)}</span>
                {ingredient.quantity > 0 && (
                  <span className={styles.ingredientQuantity}>
                    {ingredient.quantity} {ingredient.unit}
                  </span>
                )}
              </div>
              <Chip tone={state} className={styles.ingredientChip}>
                <Icon name={STATUS_ICONS[state]} size={16} />
                {STATUS_LABELS[state]}
              </Chip>
            </li>
          );
        })}
      </ul>

      <SubstitutionHints recipe={recipe} />
    </Screen>
  );
}
