// Ícono de cada aviso visual (RF-26, RF-39). Cada acción tiene el suyo: la dirección de la flecha
// dice hacia dónde se va, para entender el aviso sin leer ni oír nada.

import type { CueKind } from '../core/contracts';
import type { IconName } from '../ui/icons';

export const CUE_ICONS: Record<CueKind, IconName> = {
  success: 'circle-check',
  error: 'x',
  gesture: 'hand',
  next: 'arrow-right',
  previous: 'arrow-left',
  repeat: 'rotate-ccw',
  listening: 'mic',
  pause: 'pause',
  resume: 'play',
  timer: 'timer',
  celebration: 'party-popper',
};
