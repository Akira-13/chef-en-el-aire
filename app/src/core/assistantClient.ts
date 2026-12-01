// Cliente del Gateway LLM. Si la red o el servidor fallan, devuelve "no disponible" en vez de
// lanzar un error, para que la interfaz siga con la receta original (RF-10, CA-35.2).

import {
  ASSISTANT_ROUTES,
  ASSISTANT_UNAVAILABLE_MESSAGE,
  type AdaptRequest,
  type AdaptResponse,
  type AskRequest,
  type AskResponse,
  type AssistantUnavailable,
  type ExplainRequest,
  type ExplainResponse,
  type IntentRequest,
  type IntentResponse,
} from '@chef/shared';

const unavailable: AssistantUnavailable = {
  status: 'unavailable',
  message: ASSISTANT_UNAVAILABLE_MESSAGE,
};

// Una intención lenta ya no sirve: pasado este tiempo la interfaz sigue con las reglas locales (RNF-01).
const INTENT_TIMEOUT_MS = 4000;

async function post<TResponse extends { status: string }, TFallback>(
  url: string,
  body: unknown,
  fallback: TFallback,
  timeoutMs?: number,
): Promise<TResponse | TFallback> {
  const controller = new AbortController();
  const timer =
    timeoutMs === undefined ? undefined : setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data: unknown = await res.json().catch(() => null);
    if (data && typeof data === 'object' && 'status' in data) return data as TResponse;
    return fallback;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

export const assistantClient = {
  adapt: (request: AdaptRequest) =>
    post<AdaptResponse, AssistantUnavailable>(ASSISTANT_ROUTES.adapt, request, unavailable),
  ask: (request: AskRequest) =>
    post<AskResponse, AssistantUnavailable>(ASSISTANT_ROUTES.ask, request, unavailable),
  explain: (request: ExplainRequest) =>
    post<ExplainResponse, AssistantUnavailable>(ASSISTANT_ROUTES.explain, request, unavailable),
  // Traduce una frase libre a un comando; nunca lanza error ni espera más de 4 s.
  intent: (request: IntentRequest) =>
    post<IntentResponse, IntentResponse>(
      ASSISTANT_ROUTES.intent,
      request,
      { status: 'unavailable' },
      INTENT_TIMEOUT_MS,
    ),
};
