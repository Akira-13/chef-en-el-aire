// Recorrido inicial de menos de 2 minutos: el usuario practica "siguiente" por voz y por gesto,
// sin leer un manual (HU-36, CA-36.1). Ningún paso obliga a usar un canal: siempre se puede seguir
// con un toque, porque no todos pueden hablar o hacer gestos (RF-24).

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Channel } from '@chef/shared';
import { commandBus, useCommands } from '../core/commandBus';
import { enterScreen, updateCommandContext } from '../core/commandContext';
import { output } from '../core/services';
import { setChannels, useChannelStore } from '../input/channelStore';
import { isVoiceSupported, requestMicrophone } from '../input/voice/recognizer';
import { AccessibilitySetup } from '../profile/AccessibilitySetup';
import { DietarySetup } from '../profile/DietarySetup';
import { NameSetup } from '../profile/NameSetup';
import { Button, Icon, Screen, type IconName } from '../ui';
import { useFocusNavigation } from '../ui/useFocusNavigation';
import { markOnboarded } from './onboardingState';
import styles from './onboarding.module.css';
import shared from './shared.module.css';

interface OnboardingStep {
  art: IconName;
  title: string;
  text: string;
  /** Canal que se practica en este paso. */
  channel?: Channel;
  /** Bloque extra del paso: permisos de los sensores o referencia de gestos. */
  extra?: 'permissions' | 'gestures';
}

// Los cuatro gestos que reconoce la app (RF-20, RF-22). El deslizamiento es hacia el lado del
// usuario: izquierda avanza y derecha retrocede, igual que la ayuda contextual.
const GESTURES: readonly { art: IconName; name: string; how: string }[] = [
  { art: 'arrow-left', name: 'Siguiente', how: 'Desliza la mano a tu izquierda' },
  { art: 'arrow-right', name: 'Anterior', how: 'Desliza la mano a tu derecha' },
  { art: 'hand', name: 'Pausar', how: 'Palma abierta sostenida' },
  { art: 'thumbs-up', name: 'Confirmar', how: 'Pulgar arriba' },
];

const STEPS: OnboardingStep[] = [
  {
    art: 'cooking-pot',
    title: '¡Hola, Chef!',
    text: 'Cocina sin tocar la pantalla. Usa tu voz y gestos en el aire para avanzar paso a paso, incluso con las manos ocupadas.',
    extra: 'permissions',
  },
  {
    art: 'mic',
    title: 'Prueba con la voz',
    // La instrucción va al final: si viene antes, el usuario habla mientras la app sigue leyendo
    // y el micrófono pierde «chef» por la voz del altavoz.
    text: 'La palabra «chef» evita que la app reaccione a otras conversaciones. Di «chef, siguiente».',
    channel: 'voice',
  },
  {
    art: 'hand',
    title: 'Prueba con un gesto',
    text: 'Desliza la mano hacia la izquierda frente a la cámara.',
    channel: 'gesture',
    extra: 'gestures',
  },
  {
    art: 'arrow-left-right',
    title: 'Muévete por cualquier pantalla',
    text: 'Di «siguiente», «anterior» y «confirmo» para recorrer y elegir en cualquier pantalla, o desliza la mano y levanta el pulgar. Para volver, di «volver» o haz el gesto de dos dedos en V.',
  },
  {
    art: 'party-popper',
    title: '¡Listo para cocinar!',
    text: 'Si te pierdes, di «chef, ayuda» y te digo qué puedes hacer.',
  },
];

// Pausa para que se note el "¡Muy bien!" antes de pasar al siguiente paso.
const SUCCESS_PAUSE_MS = 900;

/**
 * Estado de los dos sensores. La capa de entrada los pide sola en esta pantalla (la voz pide el
 * permiso del navegador y la cámara arranca para los gestos); aquí se muestra el resultado y se
 * ofrece reintentar si el usuario lo rechazó. Seguir sin ellos es válido (RF-24).
 */
function SensorPermissions() {
  const { voice, voiceEnabled, camera, cameraUserOff } = useChannelStore();

  async function enableVoice() {
    if (await requestMicrophone()) setChannels({ voiceEnabled: true, voice: 'off' });
    else setChannels({ voice: 'error' });
  }

  const voiceOn = voiceEnabled && voice !== 'error';
  const voiceLost = voice === 'error' || (!voiceEnabled && !isVoiceSupported());
  const cameraOn = camera === 'on' && !cameraUserOff;
  const cameraBusy = camera === 'starting' && !cameraUserOff;
  const cameraLost = camera === 'error';

  return (
    <section className={styles.permissions} aria-labelledby="perm-title">
      <h2 id="perm-title" className={styles.permTitle}>
        Permisos necesarios
      </h2>
      <p className={shared.muted}>
        Solo se usan mientras cocinas. El video de la cámara nunca sale de tu teléfono.
      </p>
      <div className={styles.permRow}>
        <span className={styles.permIcon} aria-hidden="true">
          <Icon name="mic" size={24} />
        </span>
        <div className={styles.permText}>
          <strong>Micrófono</strong>
          <span>Para decir «chef, siguiente»</span>
        </div>
        {voiceOn ? (
          <span className={styles.permState}>
            <Icon name="check" size={16} />
            Activado
          </span>
        ) : voiceLost ? (
          <Button variant="secondary" onClick={() => void enableVoice()}>
            Reintentar
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => void enableVoice()}>
            Activar
          </Button>
        )}
      </div>
      <div className={styles.permRow}>
        <span className={styles.permIcon} aria-hidden="true">
          <Icon name="camera" size={24} />
        </span>
        <div className={styles.permText}>
          <strong>Cámara</strong>
          <span>Para detectar tus gestos</span>
        </div>
        {cameraOn ? (
          <span className={styles.permState}>
            <Icon name="check" size={16} />
            Activada
          </span>
        ) : cameraBusy ? (
          <span className={styles.permState}>Abriendo…</span>
        ) : (
          <Button
            variant="secondary"
            onClick={() => commandBus.emit({ type: 'cameraOn' }, 'touch')}
          >
            {cameraLost ? 'Reintentar' : 'Activar'}
          </Button>
        )}
      </div>
      <p className={shared.muted}>También puedes tocar la pantalla en cualquier momento.</p>
    </section>
  );
}

/** Referencia de los cuatro gestos reconocidos, junto al paso donde se practica el primero. */
function GestureLegend() {
  return (
    <section className={styles.gestureLegend} aria-labelledby="gestures-title">
      <h2 id="gestures-title" className={styles.permTitle}>
        Tus 4 gestos
      </h2>
      <ul className={styles.gestureGrid}>
        {GESTURES.map((g) => (
          <li key={g.name} className={styles.gestureCard}>
            <span className={styles.gestureArt} aria-hidden="true">
              <Icon name={g.art} size={28} />
            </span>
            <strong>{g.name}</strong>
            <span className={shared.muted}>{g.how}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function OnboardingScreen() {
  const navigate = useNavigate();
  // Primero el nombre, que crea el perfil (CA-22.3); luego alergias y dieta (CA-23.3), la
  // configuración de accesibilidad (CA-22.2) y después el recorrido. Así lo que se configure se
  // guarda en el perfil nuevo.
  const [named, setNamed] = useState(false);
  const [fed, setFed] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [index, setIndex] = useState(0);
  const [practiced, setPracticed] = useState(false);
  const pause = useRef<number | undefined>(undefined);
  const step = STEPS[index] ?? STEPS[0]!;
  const isLast = index === STEPS.length - 1;

  const finish = useCallback(() => {
    markOnboarded();
    output.stop();
    navigate('/', { replace: true });
  }, [navigate]);

  const advance = useCallback(() => {
    window.clearTimeout(pause.current);
    setPracticed(false);
    setIndex((current) => current + 1);
  }, []);

  useEffect(() => enterScreen('onboarding'), []);
  // La ayuda («chef, ayuda») dice lo que vale en el paso en que está la persona.
  useEffect(() => {
    updateCommandContext({
      onboardingStep: !named ? 'name' : !fed ? 'diet' : !configured ? 'accessibility' : 'tour',
    });
  }, [named, fed, configured]);
  useEffect(() => () => window.clearTimeout(pause.current), []);

  // Cada paso corta la lectura del anterior: si se acumulan, el usuario termina hablando encima.
  useEffect(() => {
    if (!configured) return;
    output.stop();
    output.announce({ text: `${step.title}. ${step.text}`, kind: 'info' });
  }, [step, configured]);

  // Con siguiente, anterior y pulgar arriba se recorren «Continuar» y «Saltar», como en las demás
  // pantallas. Antes de configurar mandan los pasos de nombre, alergias y accesibilidad, y el
  // «siguiente» que se practica en su canal avanza el recorrido en vez de mover el foco.
  useFocusNavigation(
    (command, channel) =>
      !configured || (command.type === 'next' && channel === step.channel && !practiced),
  );

  useCommands(({ command, channel }) => {
    // «Volver» (✌️ o voz) retrocede un paso del recorrido.
    if (command.type === 'back' && configured) {
      if (index > 0) {
        window.clearTimeout(pause.current);
        setPracticed(false);
        setIndex(index - 1);
      }
      return;
    }
    // «Continuar» por voz hace lo mismo que el botón del pie, también en los pasos de práctica.
    if (command.type === 'resume' && configured) {
      if (isLast) finish();
      else advance();
      return;
    }
    if (command.type !== 'next' || channel !== step.channel || practiced) return;
    setPracticed(true);
    output.cue('success');
    output.announce({ text: '¡Muy bien!', kind: 'success' });
    pause.current = window.setTimeout(advance, SUCCESS_PAUSE_MS);
  });

  if (!named) {
    return (
      <Screen title="Bienvenida" header={<span className={shared.brand}>Chef en el Aire</span>}>
        <NameSetup onDone={() => setNamed(true)} />
      </Screen>
    );
  }

  if (!fed) {
    return (
      <Screen title="Bienvenida" header={<span className={shared.brand}>Chef en el Aire</span>}>
        <DietarySetup onDone={() => setFed(true)} />
      </Screen>
    );
  }

  if (!configured) {
    return (
      <Screen title="Bienvenida" header={<span className={shared.brand}>Chef en el Aire</span>}>
        <AccessibilitySetup onDone={() => setConfigured(true)} />
      </Screen>
    );
  }

  return (
    <Screen
      title="Bienvenida"
      fixed
      header={
        <>
          <span className={shared.brand}>Chef en el Aire</span>
          {!isLast && (
            <Button variant="ghost" onClick={finish}>
              Saltar
            </Button>
          )}
        </>
      }
      footer={
        <Button size="lg" block onClick={isLast ? finish : advance}>
          {isLast ? 'Empezar' : 'Continuar'}
        </Button>
      }
    >
      <div key={index} className={styles.onboarding} data-extra={step.extra}>
        {index === 0 ? (
          <div className={styles.welcomeHero}>
            <span className={styles.welcomeMark} aria-hidden="true">
              <Icon name={step.art} size={32} />
            </span>
            <div>
              <p className={styles.eyebrow}>Chef en el Aire</p>
              <h1 className={styles.welcomeTitle}>{step.title}</h1>
            </div>
          </div>
        ) : (
          <>
            <span className={styles.heroIcon} aria-hidden="true">
              <Icon name={step.art} size={64} strokeWidth={1.5} />
            </span>
            <h1 className={shared.title}>{step.title}</h1>
          </>
        )}
        <p className={styles.onboardingText}>{step.text}</p>
        {practiced && (
          <p className={styles.cheer}>
            <Icon name="party-popper" size={20} />
            ¡Muy bien!
          </p>
        )}
        {step.extra === 'permissions' && <SensorPermissions />}
        {step.extra === 'gestures' && <GestureLegend />}
      </div>
      <p className={shared.muted} aria-hidden="true">
        {index + 1} de {STEPS.length}
      </p>
    </Screen>
  );
}
