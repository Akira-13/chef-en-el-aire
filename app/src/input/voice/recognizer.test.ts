import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Command } from '@chef/shared';
import { isEcho } from './echo';
import { QUESTION_JOIN_MS, startVoice } from './recognizer';

interface FakeResult {
  transcript: string;
  isFinal: boolean;
}

/** Reconocimiento falso: las pruebas entregan resultados como lo hace Chrome en Android. */
class FakeRecognition {
  static last: FakeRecognition;
  lang = '';
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  onresult: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  aborted = 0;
  private results: FakeResult[] = [];

  constructor() {
    FakeRecognition.last = this;
  }

  starts = 0;

  start(): void {
    this.starts++;
  }
  stop(): void {}

  abort(): void {
    this.aborted++;
    this.results = [];
    this.onend?.();
  }

  /** Fija el resultado `index` de la sesión y avisa desde `resultIndex`. */
  emit(index: number, transcript: string, isFinal: boolean, resultIndex = index): void {
    this.results[index] = { transcript, isFinal };
    const results = this.results.map((r) =>
      Object.assign([{ transcript: r.transcript, confidence: 0.9 }], { isFinal: r.isFinal }),
    );
    this.onresult?.({ resultIndex, results });
  }
}

describe('reconocimiento de voz continuo', () => {
  let commands: Command[];
  let woke: number;
  let spoken: string[];

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    commands = [];
    woke = 0;
    spoken = [];
    startVoice(
      {
        onCommand: (command) => commands.push(command),
        onError: () => {},
        onWake: () => woke++,
      },
      { isEcho: (transcript) => isEcho(transcript, spoken) },
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('si el parcial se queda en "chef", no corta la sesión y espera el resto', () => {
    const rec = FakeRecognition.last;
    rec.emit(0, 'chef', false);
    vi.advanceTimersByTime(1500);
    expect(woke).toBe(1);
    expect(rec.aborted).toBe(0);
    rec.emit(0, 'chef tengo arroz y cebolla', true);
    expect(commands).toEqual([{ type: 'addPantry', items: ['arroz', 'cebolla'] }]);
  });

  it('un final repetido por Android se ejecuta una sola vez', () => {
    const rec = FakeRecognition.last;
    rec.emit(0, 'chef siguiente', true);
    rec.emit(0, 'chef siguiente', true, 0);
    rec.emit(1, 'chef siguiente', true);
    expect(commands).toEqual([{ type: 'next' }]);
  });

  it('el final de una frase ya tomada por silencio no se vuelve a ejecutar', () => {
    const rec = FakeRecognition.last;
    rec.emit(0, 'chef siguiente', false);
    vi.advanceTimersByTime(1500);
    expect(rec.aborted).toBe(1);
    rec.emit(0, 'chef siguiente', true);
    expect(commands).toEqual([{ type: 'next' }]);
  });

  it('una pregunta a medias tomada por silencio no se responde; la frase completa sí', () => {
    const rec = FakeRecognition.last;
    rec.emit(0, 'chef busca', false);
    vi.advanceTimersByTime(1500);
    expect(commands).toEqual([]);
    expect(rec.aborted).toBe(0);
    rec.emit(0, 'chef busca pollo', true);
    expect(commands).toEqual([{ type: 'search', query: 'pollo' }]);
  });

  it('no toma como orden la voz de la app que oye el micrófono', () => {
    const rec = FakeRecognition.last;
    rec.emit(0, 'chef tengo arroz', true);
    spoken.push('Agregué arroz a tu despensa.');
    // Dentro de la ventana de seguimiento, sin "chef", la voz del altavoz llega al micrófono.
    rec.emit(1, 'agregue arroz a tu despensa', true);
    spoken.push('Prueba con «chef, busca pollo».');
    rec.emit(2, 'chef busca pollo', true);
    expect(commands).toEqual([{ type: 'addPantry', items: ['arroz'] }]);
  });

  it('une una pregunta que Android cortó en una pausa', () => {
    const rec = FakeRecognition.last;
    rec.emit(0, 'chef que', true);
    rec.emit(1, 'puedo cocinar con lo que tengo', true);
    expect(commands).toEqual([]);
    vi.advanceTimersByTime(QUESTION_JOIN_MS);
    expect(commands).toEqual([{ type: 'ask', question: 'que puedo cocinar con lo que tengo' }]);
  });

  it('una orden partida en una pausa también se une ("busca" + "pollo")', () => {
    const rec = FakeRecognition.last;
    rec.emit(0, 'chef busca', true);
    rec.emit(1, 'pollo', true);
    vi.advanceTimersByTime(QUESTION_JOIN_MS);
    expect(commands).toEqual([{ type: 'search', query: 'pollo' }]);
  });

  it('una pregunta completa se envía al terminar la espera', () => {
    const rec = FakeRecognition.last;
    rec.emit(0, 'chef que puedo cocinar', true);
    vi.advanceTimersByTime(QUESTION_JOIN_MS - 1);
    expect(commands).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(commands).toEqual([{ type: 'ask', question: 'que puedo cocinar' }]);
  });

  it('un comando con "chef" mientras se espera envía la pregunta y luego el comando', () => {
    const rec = FakeRecognition.last;
    rec.emit(0, 'chef como se pica la cebolla', true);
    rec.emit(1, 'chef siguiente', true);
    expect(commands).toEqual([
      { type: 'ask', question: 'como se pica la cebolla' },
      { type: 'next' },
    ]);
  });

  it('acepta "chef" mal transcrito como en los registros del celular', () => {
    const rec = FakeRecognition.last;
    rec.emit(0, ' Jeff busca pollo', true);
    vi.advanceTimersByTime(3000);
    rec.emit(1, ' se busca apoyo', true);
    vi.advanceTimersByTime(3000);
    rec.emit(2, ' qué ayuda', true);
    expect(commands).toEqual([
      { type: 'search', query: 'pollo' },
      { type: 'search', query: 'apoyo' },
      { type: 'help' },
    ]);
  });

  it('una charla que empieza con "se" o "que" no se toma como orden', () => {
    const rec = FakeRecognition.last;
    rec.emit(0, ' sugerencia de que ustedes cocinar por ejemplo', true);
    rec.emit(1, ' se me olvidó la sal', true);
    rec.emit(2, ' que rico huele', true);
    vi.advanceTimersByTime(3000);
    expect(commands).toEqual([]);
  });

  it('la misma orden dicha de nuevo pasado un momento sí se ejecuta', () => {
    const rec = FakeRecognition.last;
    rec.emit(0, 'chef siguiente', true);
    vi.advanceTimersByTime(3000);
    rec.emit(1, 'siguiente', true);
    expect(commands).toEqual([{ type: 'next' }, { type: 'next' }]);
  });
});

describe('errores de red del servicio de voz (RNF-15)', () => {
  let errors: string[];
  let recovered: number;
  let stop: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    errors = [];
    recovered = 0;
    stop = startVoice({
      onCommand: () => {},
      onError: (kind) => errors.push(kind),
      onRecover: () => recovered++,
    });
  });

  afterEach(() => {
    stop();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** Chrome avisa del error y enseguida cierra la sesión. */
  function networkError(): void {
    const rec = FakeRecognition.last;
    rec.onerror?.({ error: 'network' });
    rec.onend?.();
  }

  it('un fallo pasajero no avisa y el micrófono se reabre solo', () => {
    const rec = FakeRecognition.last;
    expect(rec.starts).toBe(1);
    networkError();
    expect(errors).toEqual([]);
    // Espera 1 s antes de reintentar, no reabre en el acto.
    expect(rec.starts).toBe(1);
    vi.advanceTimersByTime(1000);
    expect(rec.starts).toBe(2);
  });

  it('avisa recién al tercer fallo seguido, y una sola vez', () => {
    const rec = FakeRecognition.last;
    networkError();
    vi.advanceTimersByTime(1000);
    networkError();
    expect(errors).toEqual([]);
    vi.advanceTimersByTime(2000);
    networkError();
    expect(errors).toEqual(['network']);
    vi.advanceTimersByTime(4000);
    networkError();
    vi.advanceTimersByTime(8000);
    networkError();
    expect(errors).toEqual(['network']);
    // Sigue intentando: no queda muerta.
    expect(rec.starts).toBeGreaterThanOrEqual(5);
  });

  it('la espera entre reintentos crece de 1 a 8 segundos', () => {
    const rec = FakeRecognition.last;
    const waits: number[] = [];
    for (let i = 0; i < 6; i++) {
      const before = rec.starts;
      networkError();
      let waited = 0;
      while (rec.starts === before && waited < 20000) {
        vi.advanceTimersByTime(500);
        waited += 500;
      }
      waits.push(waited);
    }
    expect(waits).toEqual([1000, 2000, 4000, 8000, 8000, 8000]);
  });

  it('si el servicio vuelve a responder, avisa que la voz volvió y se reinicia la cuenta', () => {
    for (let i = 0; i < 3; i++) {
      networkError();
      vi.advanceTimersByTime(8000);
    }
    expect(errors).toEqual(['network']);
    FakeRecognition.last.emit(0, 'chef siguiente', true);
    expect(recovered).toBe(1);
    // Una nueva racha vuelve a empezar de cero y no avisa con el primer fallo.
    networkError();
    expect(errors).toEqual(['network']);
  });

  it('un «no-speech» también prueba que el servicio responde', () => {
    for (let i = 0; i < 3; i++) {
      networkError();
      vi.advanceTimersByTime(8000);
    }
    FakeRecognition.last.onerror?.({ error: 'no-speech' });
    expect(recovered).toBe(1);
  });

  it('sin avisar antes no dice que la voz volvió', () => {
    networkError();
    vi.advanceTimersByTime(1000);
    FakeRecognition.last.emit(0, 'chef siguiente', true);
    expect(recovered).toBe(0);
  });

  it('el permiso denegado sigue siendo definitivo', () => {
    const rec = FakeRecognition.last;
    rec.onerror?.({ error: 'not-allowed' });
    rec.onend?.();
    vi.advanceTimersByTime(10000);
    expect(errors).toEqual(['not-allowed']);
    expect(rec.starts).toBe(1);
  });

  it('si la sesión se cierra enseguida y sin oír nada, reabre con pausas cada vez mayores', () => {
    const rec = FakeRecognition.last;
    const base = rec.starts;
    // La primera sesión corta se reabre en el acto (cierre normal de Android).
    rec.onend?.();
    expect(rec.starts).toBe(base + 1);
    // Las siguientes esperan 250 ms, 500 ms, 1 s… en vez de formar un ciclo sin pausa.
    rec.onend?.();
    expect(rec.starts).toBe(base + 1);
    vi.advanceTimersByTime(249);
    expect(rec.starts).toBe(base + 1);
    vi.advanceTimersByTime(1);
    expect(rec.starts).toBe(base + 2);
    rec.onend?.();
    vi.advanceTimersByTime(499);
    expect(rec.starts).toBe(base + 2);
    vi.advanceTimersByTime(1);
    expect(rec.starts).toBe(base + 3);
  });

  it('una sesión en la que se oyó algo reinicia la espera', () => {
    const rec = FakeRecognition.last;
    rec.onend?.();
    rec.onend?.();
    vi.advanceTimersByTime(250);
    const base = rec.starts;
    rec.emit(0, 'chef', false);
    rec.onend?.();
    expect(rec.starts).toBe(base + 1);
  });
});
