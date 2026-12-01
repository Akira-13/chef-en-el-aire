// Indicadores de micrófono y cámara activos, con control para apagarlos (RF-21, CA-16.2).

import { Icon } from '../ui/icons';
import { commandBus } from '../core/commandBus';
import { output, useProfile } from '../core/services';
import { setChannels, useChannelStore } from './channelStore';
import { reportFallback } from './fallback';
import styles from './input.module.css';
import { requestMicrophone } from './voice/recognizer';
import { WAKE_WORD } from './voice/wakeWord';

export function ChannelStatus() {
  const prefs = useProfile().accessibility;
  const { voice, camera, voiceEnabled, cameraUserOff, wakeArmed, gesturesLockedUntil } =
    useChannelStore();
  const voiceAllowed = prefs.activeInputs.includes('voz') && !prefs.voiceDisabled;
  const gesturesAllowed = prefs.activeInputs.includes('gestos');

  async function toggleVoice() {
    if (voiceEnabled) {
      setChannels({ voiceEnabled: false });
      output.announce({ text: 'Voz desactivada.', kind: 'info' });
      return;
    }
    const askedAt = performance.now();
    if (await requestMicrophone()) {
      setChannels({ voiceEnabled: true });
      output.announce({
        text: `Voz activada. Di «${WAKE_WORD}» antes de cada orden.`,
        kind: 'info',
      });
    } else {
      setChannels({ voice: 'error' });
      reportFallback('not-allowed', askedAt);
    }
  }

  const voiceLabel = !voiceEnabled
    ? 'Activar voz'
    : voice === 'error'
      ? 'Sin voz'
      : wakeArmed
        ? 'Te escucho…'
        : `Di «${WAKE_WORD}…»`;

  // Texto largo para lectores de pantalla y texto corto para la pastilla, que a 360 px debe caber
  // junto a la otra y al botón de salir.
  const cameraLabel =
    gesturesLockedUntil > 0
      ? 'Gestos bloqueados'
      : camera === 'on'
        ? 'Cámara activa'
        : camera === 'starting'
          ? 'Abriendo cámara…'
          : camera === 'error'
            ? 'Cámara no disponible'
            : 'Cámara apagada';
  const cameraShort = camera === 'starting' ? 'Abriendo' : cameraLabel;

  return (
    <div className={styles.status}>
      {voiceAllowed && (
        <button
          type="button"
          className={styles.pill}
          data-state={voiceEnabled ? voice : 'off'}
          data-armed={wakeArmed || undefined}
          aria-pressed={voiceEnabled}
          aria-label={voiceEnabled ? 'Desactivar voz' : 'Activar voz'}
          onClick={() => void toggleVoice()}
        >
          <Icon name="mic" size={16} />
          <span className={styles.pillText}>{voiceLabel}</span>
        </button>
      )}
      {gesturesAllowed && (
        <button
          type="button"
          className={styles.pill}
          data-state={cameraUserOff ? 'off' : camera}
          aria-pressed={!cameraUserOff}
          aria-label={cameraUserOff ? 'Encender cámara' : `${cameraLabel}. Apagar cámara`}
          onClick={() =>
            commandBus.emit({ type: cameraUserOff ? 'cameraOn' : 'cameraOff' }, 'touch')
          }
        >
          <Icon name="camera" size={16} />
          <span className={styles.pillText}>{cameraUserOff ? 'Cámara apagada' : cameraShort}</span>
        </button>
      )}
    </div>
  );
}
