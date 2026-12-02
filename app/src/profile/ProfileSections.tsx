// Secciones de la pantalla de perfil: despensa (RF-03), cómo te habla el asistente (RF-41),
// lo que aprendí de ti (RF-30), mis platos (RF-31), alias de la Comunidad (RF-33) y control de
// los datos (RNF-11).

import { useRef, useState, type FormEvent } from 'react';
import type { SkillLevel } from '@chef/shared';
import { AliasForm } from '../community/AliasField';
import { removeOwnPosts } from '../community/outbox';
import { clearCommunityData } from '../community/storage';
import { useCommands } from '../core/commandBus';
import { metrics } from '../core/metrics';
import { useRecipes } from '../core/recipes';
import { output, profileService, useProfile } from '../core/services';
import { addToPantry } from '../personalization';
import { Button, Icon, SectionCard } from '../ui';
import { Choice, type SectionState } from './AccessibilitySettings';
import { describeLearned, findLearnedItem, forgetLearned } from './learned';
import styles from './profile.module.css';
import {
  DATA_SUMMARY,
  assistantSummary,
  communitySummary,
  dishesSummary,
  learnedSummary,
  pantrySummary,
} from './summaries';

function useRecipeName(): (id: string) => string {
  const { recipes } = useRecipes();
  return (id) => recipes.find((r) => r.id === id)?.name ?? id;
}

export function PantryEditor({ open, onToggle }: SectionState) {
  const profile = useProfile();
  const { pantry } = profile;
  const [text, setText] = useState('');

  function add(event: FormEvent) {
    event.preventDefault();
    // Se pueden agregar varios a la vez: "papa, pollo y ají amarillo".
    const items = text.split(/,|\by\b/).map((item) => item.trim());
    if (!items.some(Boolean)) return;
    void profileService.update((p) => ({ ...p, pantry: addToPantry(p.pantry, items) }));
    setText('');
  }

  function remove(item: string) {
    void profileService.update((p) => ({ ...p, pantry: p.pantry.filter((i) => i !== item) }));
    output.announce({ text: `Quité ${item} de tu despensa.`, kind: 'info' });
  }

  return (
    <SectionCard
      id="despensa"
      icon="shopping-bag"
      title="Mi despensa"
      summary={pantrySummary(profile)}
      open={open}
      onToggle={onToggle}
    >
      <form className={styles.pantryForm} onSubmit={add}>
        <label className={styles.pantryField}>
          <span className="visually-hidden">Ingrediente para agregar</span>
          <input
            className={styles.textInput}
            value={text}
            placeholder="Ej.: papa, pollo y ají amarillo"
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <Button type="submit" disabled={!text.trim()}>
          Agregar
        </Button>
      </form>
      {pantry.length ? (
        <ul className={styles.chips} aria-label="Ingredientes en tu despensa">
          {pantry.map((item) => (
            <li key={item} className={styles.removableChip}>
              {item}
              <button
                type="button"
                className={styles.chipRemove}
                aria-label={`Quitar ${item}`}
                onClick={() => remove(item)}
              >
                <Icon name="x" size={18} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>Tu despensa está vacía. También puedes decir "tengo papa".</p>
      )}
    </SectionCard>
  );
}

export const SKILL_LABELS: Record<SkillLevel, string> = {
  novato: 'Novato',
  intermedio: 'Intermedio',
  avanzado: 'Avanzado',
};

// Tonos de los perfiles de prueba; el asistente recibe el texto tal cual en cada pedido.
export const ASSISTANT_TONES = [
  'cordial y directo',
  'animado y paciente',
  'calmado',
  'amigable',
] as const;

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Opciones de tono; si el perfil trae uno que no está en la lista, se agrega para no perderlo. */
export function toneOptions(current: string): Record<string, string> {
  const tones = ASSISTANT_TONES.includes(current as (typeof ASSISTANT_TONES)[number])
    ? ASSISTANT_TONES
    : [...ASSISTANT_TONES, current];
  return Object.fromEntries(tones.map((tone) => [tone, capitalize(tone)]));
}

// RF-41, CA-33.1: el nivel cambia las sugerencias y cómo explica el asistente; el tono, cómo
// habla. Ambos se guardan al instante.
export function AssistantSettings({ open, onToggle }: SectionState) {
  const profile = useProfile();
  const { skillLevel, emotional } = profile;

  function changeLevel(level: SkillLevel) {
    void profileService.update((p) => ({ ...p, skillLevel: level }));
    output.announce({ text: `Nivel: ${SKILL_LABELS[level]}.`, kind: 'info' });
  }

  function changeTone(tone: string) {
    void profileService.update((p) => ({
      ...p,
      emotional: { ...p.emotional, assistantTone: tone },
    }));
    output.announce({ text: `Tono del asistente: ${tone}.`, kind: 'info' });
  }

  return (
    <SectionCard
      id="asistente"
      icon="sparkles"
      title="Cómo me habla el asistente"
      summary={assistantSummary(profile, SKILL_LABELS[skillLevel])}
      open={open}
      onToggle={onToggle}
    >
      <Choice
        legend="Mi nivel en la cocina"
        name="nivel"
        value={skillLevel}
        options={SKILL_LABELS}
        onChange={changeLevel}
      />
      <Choice
        legend="Tono del asistente"
        name="tono"
        value={emotional.assistantTone}
        options={toneOptions(emotional.assistantTone)}
        onChange={changeTone}
      />
    </SectionCard>
  );
}

export function LearnedSection({ open, onToggle }: SectionState) {
  const profile = useProfile();
  const recipeName = useRecipeName();
  const items = describeLearned(profile, recipeName);

  function forget(key: string, label: string) {
    void profileService.update((p) => forgetLearned(p, key));
    output.announce({ text: `Listo, olvidé: ${label}.`, kind: 'info' });
  }

  // «olvida que me gusta el picante» (CA-25.2): borra el dato que nombra la frase. Si no queda
  // claro cuál es, no borra nada y abre la lista para elegir.
  useCommands(({ command }) => {
    if (command.type !== 'forget') return;
    const match = findLearnedItem(items, command.item);
    if (match.kind === 'found') {
      forget(match.item.key, match.item.label);
      return;
    }
    if (!open) onToggle();
    output.announce({
      text:
        match.kind === 'none'
          ? `No encontré «${command.item}» en lo que aprendí de ti. Te abro la lista.`
          : `Hay ${match.items.length} datos parecidos: ${match.items.map((i) => i.label).join('; ')}. Dime cuál con más detalle.`,
      kind: 'info',
    });
  });

  return (
    <SectionCard
      id="aprendido"
      icon="book-open"
      title="Lo que aprendí de ti"
      summary={learnedSummary(items.length)}
      open={open}
      onToggle={onToggle}
    >
      {items.length ? (
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item.key} className={styles.listItem}>
              <span className={styles.listText}>
                <span>{item.label}</span>
                <span className={styles.muted}>Porque {item.origin}</span>
              </span>
              <Button
                variant="ghost"
                aria-label={`Borrar: ${item.label}`}
                onClick={() => forget(item.key, item.label)}
              >
                Borrar
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>Aún no aprendí nada de ti. Lo haré mientras cocinas.</p>
      )}
    </SectionCard>
  );
}

function formatDate(date: string): string {
  const [year, month, day] = date.split('-');
  return year && month && day ? `${day}/${month}/${year}` : date;
}

export function MyDishes({ open, onToggle }: SectionState) {
  const { history } = useProfile();
  const recipeName = useRecipeName();

  return (
    <SectionCard
      id="platos"
      icon="cooking-pot"
      title="Mis platos"
      summary={dishesSummary(history.length)}
      open={open}
      onToggle={onToggle}
    >
      {history.length ? (
        <ul className={styles.list}>
          {history
            .map((entry, index) => ({ entry, index }))
            .reverse()
            .map(({ entry, index }) => (
              <li key={`${entry.recipeId}-${index}`} className={styles.listItem}>
                <span className={styles.listText}>
                  <span>{recipeName(entry.recipeId)}</span>
                  <span className={styles.muted}>{formatDate(entry.date)}</span>
                </span>
                {entry.rating ? (
                  <span
                    className={styles.stars}
                    role="img"
                    aria-label={`Valoración: ${entry.rating} de 5 estrellas`}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Icon key={n} name="star" size={18} filled={n <= entry.rating!} />
                    ))}
                  </span>
                ) : (
                  <span className={styles.muted}>Sin valorar</span>
                )}
              </li>
            ))}
        </ul>
      ) : (
        <p className={styles.muted}>Cuando termines una receta, aparecerá aquí.</p>
      )}
    </SectionCard>
  );
}

// RF-33: lo único que se publica en la Comunidad es el alias, nunca el nombre real.
export function CommunitySection({ open, onToggle }: SectionState) {
  const profile = useProfile();
  const alias = profile.community?.alias ?? '';

  return (
    <SectionCard
      id="comunidad"
      icon="users"
      title="Comunidad"
      summary={communitySummary(profile)}
      open={open}
      onToggle={onToggle}
    >
      <p className={styles.muted}>
        En la Comunidad solo se muestra tu alias. No uses tu nombre real ni datos de tu salud.
      </p>
      {/* La clave reinicia el campo al cambiar de persona o al borrar los datos. */}
      <AliasForm key={`${profile.id}:${alias}`} initial={alias} name={profile.name} />
    </SectionCard>
  );
}

function download(fileName: string, json: string): void {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

const ERASE_QUESTION =
  '¿Borrar tus preferencias, despensa, historial, alias, lo que aprendí y tus publicaciones en la Comunidad? No se puede deshacer.';

// RNF-11, CA-25.3: exportar o borrar en 2 pasos como máximo. El segundo paso se confirma tocando
// o diciendo «confirmo»: el pulgar arriba y la navegación por foco nunca borran, igual que con
// el alérgeno (CA-06.2), porque un gesto se dispara sin querer más fácil que una frase.
export function DataControls({ open, onToggle }: SectionState) {
  const profile = useProfile();
  const [confirming, setConfirming] = useState(false);
  // Dos «confirmo» seguidos llegan antes de volver a pintar: evita borrar dos veces.
  const erasing = useRef(false);

  function askToErase() {
    setConfirming(true);
    output.announce({
      text: `${ERASE_QUESTION} Para borrar di «confirmo». Para no borrar di «cancelar».`,
      short: 'Di «confirmo» para borrar o «cancelar».',
      kind: 'info',
    });
  }

  useCommands(({ command, channel }) => {
    // «exporta mis datos» descarga en 1 paso; «borra mis datos» solo abre la pregunta.
    if (command.type === 'profileData') {
      if (!open) onToggle();
      if (command.action === 'export') exportProfile();
      else if (!confirming) askToErase();
      return;
    }
    if (!confirming) return;
    if (command.type === 'confirm' && channel === 'voice') void erase();
    else if (command.type === 'cancel') {
      setConfirming(false);
      output.announce({ text: 'No borré nada.', kind: 'info' });
    }
  });

  function exportProfile() {
    download(`perfil-${profile.id}.json`, JSON.stringify(profileService.exportRaw(), null, 2));
    output.announce({ text: 'Descargué tus datos.', kind: 'success' });
  }

  async function erase() {
    if (erasing.current) return;
    erasing.current = true;
    try {
      // CA-25.3: primero se intenta borrar en el servidor lo publicado desde este teléfono;
      // después se borra lo de la Comunidad guardado aquí (clave, propias y cola). El alias se va
      // con el perfil. Sin la clave ya no se podría borrar lo que quedó publicado.
      const { failed } = await removeOwnPosts();
      clearCommunityData();
      await profileService.reset();
      setConfirming(false);
      output.announce({
        text:
          failed > 0
            ? `Borré tus datos. No pude conectarme para borrar ${failed === 1 ? 'una publicación' : `${failed} publicaciones`} de la Comunidad: quedarán publicadas.`
            : 'Borré tus datos. Volviste al perfil inicial.',
        kind: failed > 0 ? 'info' : 'success',
      });
    } finally {
      erasing.current = false;
    }
  }

  return (
    <SectionCard
      id="datos"
      icon="shield-check"
      title="Mis datos"
      summary={DATA_SUMMARY}
      open={open}
      onToggle={onToggle}
    >
      <p className={styles.muted}>
        Tu perfil se guarda solo en este teléfono. La cámara nunca se graba ni se envía.
      </p>
      <div className={styles.actions}>
        <Button variant="secondary" block icon="download" onClick={exportProfile}>
          Exportar mis datos
        </Button>
        {confirming ? (
          <div className={styles.warning} role="alertdialog" aria-labelledby="borrar-pregunta">
            <p id="borrar-pregunta">{ERASE_QUESTION}</p>
            <p className={styles.muted}>Por voz, di «confirmo» para borrar.</p>
            <div className={styles.actions}>
              <Button block data-nav-confirm="voice-only" onClick={() => void erase()}>
                Sí, borrar mis datos
              </Button>
              {/* El foco empieza en Cancelar: así un toque de más nunca borra. */}
              <Button variant="ghost" block onClick={() => setConfirming(false)} autoFocus>
                Cancelar
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="secondary" block icon="trash-2" onClick={askToErase}>
            Borrar mis datos
          </Button>
        )}
        <Button
          variant="secondary"
          block
          icon="chart-column"
          onClick={() => download('metricas-chef-en-el-aire.json', metrics.exportJson())}
        >
          Exportar métricas
        </Button>
      </div>
    </SectionCard>
  );
}
