// Pantalla de inicio: tres sugerencias personalizadas, búsqueda y despensa (RF-01, RF-02).

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { Recipe } from '@chef/shared';
import { useCookingSession } from '../cooking/session';
import { useCommands } from '../core/commandBus';
import { enterScreen } from '../core/commandContext';
import { useRecipes } from '../core/recipes';
import { output, useProfile } from '../core/services';
import { answerHomeQuestion, searchRecipes, suggestRecipes } from '../personalization';
import { useInstallPrompt } from '../pwa/install';
import { Button, IconButton, Pill, Screen } from '../ui';
import { Icon } from '../ui/icons';
import { useFocusNavigation } from '../ui/useFocusNavigation';
import { DIFFICULTY_LABELS, recipeIcon } from '../ui/labels';
import styles from './home.module.css';
import shared from './shared.module.css';

// Opciones de "¿cuánto tiempo tienes?", en minutos.
const TIME_OPTIONS = [20, 40, 60];
const SUGGESTION_COUNT = 3;

function RecipeCard({ recipe }: { recipe: Recipe }) {
  return (
    <li>
      <Link to={`/receta/${recipe.id}`} className={styles.recipeCard} data-nav>
        <span className={styles.recipeIcon}>
          <Icon name={recipeIcon(recipe.id)} size={28} />
        </span>
        <span className={styles.recipeText}>
          <span className={styles.recipeName}>{recipe.name}</span>
          <span className={shared.muted}>
            {recipe.totalMinutes} min · {DIFFICULTY_LABELS[recipe.difficulty]}
          </span>
        </span>
        <Icon name="chevron-right" size={22} className={styles.chevron} />
      </Link>
    </li>
  );
}

export function HomeScreen() {
  const navigate = useNavigate();
  const profile = useProfile();
  const { status, recipes } = useRecipes();
  const inProgressId = useCookingSession((session) => session.recipeId);
  const install = useInstallPrompt();
  const [query, setQuery] = useState('');
  const [maxMinutes, setMaxMinutes] = useState<number | null>(null);

  useEffect(() => enterScreen('home'), []);
  // `siguiente`, `anterior` y `confirmo` recorren y activan las tarjetas y los enlaces (RF-14).
  useFocusNavigation();

  const searching = query.trim().length > 0;
  const inTime = maxMinutes
    ? recipes.filter((recipe) => recipe.totalMinutes <= maxMinutes)
    : recipes;
  const suggestion = suggestRecipes(inTime, profile);
  const results = searchRecipes(recipes, query);
  const noResults = searching && status === 'ready' && results.length === 0;
  // CA-01.3: se ofrece relajar el tiempo, nunca los alérgenos, que ya vienen filtrados.
  const tooFewInTime =
    !searching &&
    status === 'ready' &&
    maxMinutes !== null &&
    suggestion.recipes.length < SUGGESTION_COUNT;
  const inProgress = recipes.find((recipe) => recipe.id === inProgressId);
  // Las recetas que se ven ahora, en el orden de la pantalla: a ellas apunta "abre la segunda".
  const visible = searching && !noResults ? results : suggestion.recipes;

  // "Abre la segunda" elige por posición; "abre el ají de gallina" busca por nombre. Si el nombre
  // coincide con varias recetas se muestran y se dice cuántas son, sin adivinar cuál (RF-14).
  function openRecipe(name?: string, position?: number) {
    if (position !== undefined) {
      const recipe = visible[position - 1];
      if (recipe) navigate(`/receta/${recipe.id}`);
      else output.announce({ text: `No hay una sugerencia número ${position}.`, kind: 'info' });
      return;
    }
    if (!name) return;
    const matches = searchRecipes(recipes, name);
    const [only] = matches;
    if (matches.length === 1 && only) navigate(`/receta/${only.id}`);
    else if (matches.length === 0)
      output.announce({ text: 'No encontré esa receta.', kind: 'info' });
    else {
      setQuery(name);
      output.announce({
        text: `Encontré ${matches.length} recetas: ${matches.map((recipe) => recipe.name).join(', ')}. ¿Cuál abro?`,
        kind: 'info',
      });
    }
  }

  // RF-02: la búsqueda también funciona por voz. Las preguntas se contestan con la despensa y
  // muestran las recetas sugeridas, que son las que nombra la respuesta.
  useCommands(({ command }) => {
    if (command.type === 'openRecipe') openRecipe(command.name, command.position);
    if (command.type === 'search') setQuery(command.query);
    if (command.type === 'ask') {
      const answer = answerHomeQuestion(command.question, suggestion.recipes, profile);
      setQuery('');
      output.announce({ ...answer, kind: 'answer' });
    }
  });

  // CA-02.3: si no hay resultados, también se dice en voz.
  useEffect(() => {
    if (noResults) output.announce({ text: 'No encontré esa receta.', kind: 'info' });
  }, [noResults]);

  return (
    <Screen
      title="Inicio"
      header={
        <>
          <span className={shared.brand}>Chef en el Aire</span>
          <div className={styles.headerActions}>
            <Link to="/comunidad" className={styles.communityLink}>
              <Icon name="users" size={20} />
              Comunidad
            </Link>
            <IconButton
              aria-label="Mi perfil"
              variant="primary"
              icon="user"
              onClick={() => navigate('/perfil')}
            />
          </div>
        </>
      }
    >
      <h1 className={styles.greeting}>Hola, {profile.name}</h1>
      {profile.accessibility.activeInputs.includes('voz') && (
        <p className={shared.muted}>Di «chef, ayuda» para ver qué puedes decir aquí.</p>
      )}

      <label className={styles.search}>
        <span className="visually-hidden">Buscar receta o ingrediente</span>
        <Icon name="search" size={22} className={styles.searchIcon} />
        <input
          className={styles.searchInput}
          type="search"
          placeholder="Buscar receta o ingrediente"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {searching && (
          <button
            type="button"
            className={styles.clearButton}
            aria-label="Borrar búsqueda"
            onClick={() => setQuery('')}
          >
            <Icon name="x" size={20} />
          </button>
        )}
      </label>

      <Link to="/perfil#despensa" className={styles.pantryLink}>
        <Icon name="shopping-bag" size={22} />
        <span className={styles.pantryText}>
          Mi despensa: {profile.pantry.join(', ') || 'vacía'}
        </span>
        <Icon name="chevron-right" size={22} className={styles.chevron} />
      </Link>

      {inProgress && !searching && (
        <>
          <h2 className={shared.sectionTitle}>Sigue cocinando</h2>
          <ul className={styles.list}>
            <li>
              <Link to={`/cocinar/${inProgress.id}`} className={styles.recipeCard} data-nav>
                <span className={styles.recipeIcon}>
                  <Icon name={recipeIcon(inProgress.id)} size={28} />
                </span>
                <span className={styles.recipeText}>
                  <span className={styles.recipeName}>{inProgress.name}</span>
                  <span className={shared.muted}>Retomar donde te quedaste</span>
                </span>
                <Icon name="chevron-right" size={22} className={styles.chevron} />
              </Link>
            </li>
          </ul>
        </>
      )}

      <h2 className={shared.sectionTitle}>{searching ? 'Resultados' : 'Para ti hoy'}</h2>
      {!searching && (
        <div className={styles.timeChips} role="group" aria-label="¿Cuánto tiempo tienes?">
          {TIME_OPTIONS.map((minutes) => (
            <Pill
              key={minutes}
              selected={maxMinutes === minutes}
              onClick={() => setMaxMinutes(maxMinutes === minutes ? null : minutes)}
            >
              {minutes} min
            </Pill>
          ))}
        </div>
      )}
      {status === 'loading' && <p role="status">Cargando recetas…</p>}
      {status === 'error' && <p role="alert">No se pudieron cargar las recetas.</p>}
      {!searching && suggestion.message && <p>{suggestion.message}</p>}
      {tooFewInTime && (
        <>
          <p role="status">Con {maxMinutes} minutos no hay muchas opciones para ti.</p>
          <Button variant="secondary" block onClick={() => setMaxMinutes(null)}>
            Ver sin límite de tiempo
          </Button>
        </>
      )}
      {noResults && <p role="status">No encontré recetas para “{query}”. Quizá te sirva:</p>}
      <ul className={styles.list}>
        {visible.map((recipe) => (
          <RecipeCard key={recipe.id} recipe={recipe} />
        ))}
      </ul>

      {install && (
        <Button variant="secondary" block onClick={install}>
          <Icon name="smartphone" size={20} /> Instalar la app
        </Button>
      )}
    </Screen>
  );
}
