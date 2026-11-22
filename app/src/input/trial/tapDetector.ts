// Detecta los toques repetidos en la esquina de la pantalla que abren el menú del facilitador.
// Los participantes no lo ven: un toque suelto, o fuera de la esquina, no hace nada.

export interface TapDetectorOptions {
  /** Toques seguidos que hacen falta. */
  taps?: number;
  /** Tiempo máximo entre el primero y el último toque. */
  windowMs?: number;
  /** Lado, en píxeles, de la esquina superior izquierda donde cuentan los toques. */
  size?: number;
}

export interface TapDetector {
  /** Registra un toque en (x, y) en el instante `at`; true cuando se completa la secuencia. */
  register(x: number, y: number, at: number): boolean;
}

export function createTapDetector({
  taps = 5,
  windowMs = 3000,
  size = 64,
}: TapDetectorOptions = {}): TapDetector {
  let times: number[] = [];
  return {
    register(x, y, at) {
      // Un toque fuera de la esquina corta la secuencia.
      if (x < 0 || y < 0 || x > size || y > size) {
        times = [];
        return false;
      }
      times = [...times.filter((time) => at - time <= windowMs), at];
      if (times.length < taps) return false;
      times = [];
      return true;
    },
  };
}
