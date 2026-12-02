// Primer paso de la bienvenida: el nombre de quien usa la app (CA-22.3). Crea un perfil nuevo
// para que la configuración de accesibilidad, las alergias y lo aprendido se guarden ahí y no
// en un perfil de prueba. El botón nunca se deshabilita: si falta el nombre se explica por qué.
// Por voz se dice «me llamo…»; con gestos no se puede dictar, así que el pulgar arriba sigue con
// un nombre por defecto que se cambia después en el Perfil (RF-24).

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useCommands } from '../core/commandBus';
import { output, profileService } from '../core/services';
import { Button } from '../ui';
import { useFocusNavigation } from '../ui/useFocusNavigation';
import {
  DEFAULT_PROFILE_NAME,
  PROFILE_NAME_MAX_LENGTH,
  defaultProfileName,
  validateProfileName,
} from './name';
import styles from './profile.module.css';

export interface NameSetupProps {
  /** Se llama cuando el perfil nuevo ya se creó y quedó seleccionado. */
  onDone(): void;
}

/** Nombre por defecto que no choca con otro perfil propio. */
function freeDefaultName(): string {
  const active = profileService.getProfile();
  const own = profileService.listProfiles().filter((p) => !p.example);
  const activeOwn = own.find((p) => p.id === active.id);
  return defaultProfileName(
    own.filter((p) => p.id !== active.id).map((p) => p.name),
    activeOwn?.name,
  );
}

export function NameSetup({ onDone }: NameSetupProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  // El nombre y el guardado en curso se leen también desde los comandos, que pueden llegar antes
  // de volver a pintar.
  const current = useRef('');
  const saving = useRef(false);
  const errorId = useId();
  const hintId = useId();

  function changeName(value: string) {
    current.current = value;
    setName(value);
    setError(undefined);
  }

  useEffect(() => {
    output.announce({
      text: 'Bienvenida. ¿Cómo te llamas? Escribe tu nombre o di «me llamo» y tu nombre. Si necesitas ayuda, di «chef, ayuda».',
      short: '¿Cómo te llamas?',
      kind: 'info',
    });
  }, []);

  // Si la bienvenida se reinicia con un perfil propio ya creado, se rellena su nombre: al
  // continuar se reutiliza ese perfil en vez de crear otro.
  useEffect(() => {
    let active = true;
    void profileService.ready.then(() => {
      const profile = profileService.getProfile();
      const own = profileService.listProfiles().find((p) => p.id === profile.id && !p.example);
      if (active && own && !current.current) changeName(own.name);
    });
    return () => {
      active = false;
    };
  }, []);

  async function save(value: string) {
    if (saving.current) return;
    const checked = validateProfileName(value);
    if (!checked.ok) {
      setError(checked.error);
      input.current?.focus();
      return;
    }
    saving.current = true;
    try {
      await profileService.createProfile(checked.name);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pude crear tu perfil. Intenta de nuevo.');
      input.current?.focus();
    } finally {
      saving.current = false;
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void save(current.current);
  }

  // Se suscribe antes que la navegación por foco: así, con el pulgar arriba sobre «Continuar»,
  // primero se pone el nombre por defecto y el clic que llega después ya no hace nada.
  useCommands(({ command, channel }) => {
    if (command.type === 'setName') {
      const checked = validateProfileName(command.name);
      if (!checked.ok) {
        setError(checked.error);
        output.announce({ text: checked.error, kind: 'error' });
        return;
      }
      changeName(checked.name);
      output.announce({
        text: `Hola, ${checked.name}. ¿Seguimos? Di «confirmo».`,
        short: `Hola, ${checked.name}.`,
        kind: 'info',
      });
      return;
    }

    const advances = command.type === 'confirm' || (command.type === 'next' && channel === 'voice');
    if (!advances) return;
    if (!current.current.trim()) {
      if (channel === 'gesture') {
        const fallback = freeDefaultName();
        changeName(fallback);
        output.announce({
          text: `Te llamaré ${fallback}. Puedes cambiarlo en tu perfil.`,
          kind: 'info',
        });
        void save(fallback);
      } else {
        output.announce({ text: 'Dime tu nombre: di «me llamo» y tu nombre.', kind: 'info' });
      }
      return;
    }
    // Con el foco en «Continuar», la navegación por foco ya lo activa.
    if (command.type === 'confirm' && document.activeElement === submitButton.current) return;
    void save(current.current);
  });
  useFocusNavigation();

  return (
    <form className={styles.section} aria-labelledby="nombre-titulo" onSubmit={submit} noValidate>
      <h2 id="nombre-titulo" className={styles.sectionTitle}>
        ¿Cómo te llamas?
      </h2>
      <p id={hintId} className={styles.muted}>
        Con tu nombre creo tu perfil: ahí se guardan tus ajustes, alergias y gustos. También puedes
        decir «me llamo» y tu nombre. Con gestos, el pulgar arriba sigue como{' '}
        {`«${DEFAULT_PROFILE_NAME}»`}, y lo cambias después en tu perfil.
      </p>
      <label className={styles.field}>
        <span>Tu nombre</span>
        <input
          ref={input}
          name="nombre"
          className={styles.nameInput}
          value={name}
          maxLength={PROFILE_NAME_MAX_LENGTH}
          autoComplete="given-name"
          autoFocus
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${hintId} ${errorId}` : hintId}
          onChange={(event) => changeName(event.target.value)}
        />
      </label>
      {error && (
        <p id={errorId} className={styles.fieldError} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <Button ref={submitButton} type="submit" size="lg" block>
          Continuar
        </Button>
      </div>
    </form>
  );
}
