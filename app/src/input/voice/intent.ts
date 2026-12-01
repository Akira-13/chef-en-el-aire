// Intención por LLM como último recurso (README de cierre, sección 2). Cuando ninguna regla de
// `parseCommand` reconoce la frase y hay conexión, se le pide al servidor que la traduzca a uno
// de los comandos que valen en la pantalla. Sin conexión, o si no corresponde a nada, se hace lo
// de siempre: pregunta libre en Cocina e Inicio y "No entendí" en las demás pantallas.

import type {
  Command,
  CommandContext,
  CommandType,
  IntentRequest,
  IntentResponse,
} from '@chef/shared';
import { metrics } from '../../core/metrics';
import { voiceCommands } from '../help';

type HelpPrefs = Parameters<typeof voiceCommands>[1];

// Donde una frase que no es comando tiene sentido como pregunta al asistente.
const ASK_SCREENS: CommandContext['screen'][] = ['cooking', 'home'];

export const INTERPRETING_TEXT = 'Interpretando…';

/**
 * Comandos que la intención puede devolver en este contexto. Nunca `confirm`: desbloquearía un
 * alérgeno con una frase ambigua (CA-06.2). Tampoco `ask`, que es justamente lo que se evita.
 */
export function allowedForIntent(ctx: CommandContext, prefs: HelpPrefs): CommandType[] {
  return voiceCommands(ctx, prefs).filter((type) => type !== 'confirm' && type !== 'ask');
}

export type IntentOutcome =
  | { kind: 'command'; command: Command }
  /** Se publica la pregunta libre, como antes de la intención. */
  | { kind: 'ask' }
  | { kind: 'notUnderstood' }
  /** Llegó otra orden o cambió la pantalla mientras se esperaba: la respuesta ya no sirve. */
  | { kind: 'stale' };

export interface IntentDeps {
  intent(request: IntentRequest): Promise<IntentResponse>;
  online(): boolean;
  /** Avisa que se está interpretando; se llama antes de esperar al servidor. */
  interpreting(): void;
  currentScreen(): CommandContext['screen'];
}

export function createIntentResolver(deps: IntentDeps) {
  let current = 0;

  return {
    /** Descarta la intención en curso, por ejemplo porque llegó otra orden. */
    cancel(): void {
      current++;
    },

    async resolve(text: string, ctx: CommandContext, prefs: HelpPrefs): Promise<IntentOutcome> {
      const id = ++current;
      const fallback: IntentOutcome = ASK_SCREENS.includes(ctx.screen)
        ? { kind: 'ask' }
        : { kind: 'notUnderstood' };
      const allowed = allowedForIntent(ctx, prefs);
      if (!deps.online() || allowed.length === 0) return fallback;

      deps.interpreting();
      const startedAt = performance.now();
      const response = await deps.intent({
        text,
        screen: ctx.screen,
        allowed,
        ...(ctx.stepNumber !== undefined && { stepNumber: ctx.stepNumber }),
        ...(ctx.suggestions && { suggestions: ctx.suggestions }),
      });
      metrics.record('voice.intent', performance.now() - startedAt, 'ms', {
        status: response.status,
        screen: ctx.screen,
      });

      if (id !== current || deps.currentScreen() !== ctx.screen) return { kind: 'stale' };
      // El servidor ya filtra contra `allowed`, pero se vuelve a filtrar aquí: un comando fuera de
      // la lista, y sobre todo un `confirm`, nunca se publica.
      if (
        response.status === 'ok' &&
        response.command.type !== 'confirm' &&
        allowed.includes(response.command.type)
      ) {
        return { kind: 'command', command: response.command };
      }
      return fallback;
    },
  };
}

export type IntentResolver = ReturnType<typeof createIntentResolver>;
