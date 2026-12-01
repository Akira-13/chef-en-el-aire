import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ASSISTANT_ROUTES, type IntentRequest } from '@chef/shared';
import { assistantClient } from './assistantClient';

const request: IntentRequest = {
  text: 'llévame a mi perfil',
  screen: 'home',
  allowed: ['openProfile', 'goHome'],
};

function respondWith(body: unknown, init?: ResponseInit) {
  return vi.fn(async () => new Response(JSON.stringify(body), init));
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('assistantClient.intent', () => {
  it('envía el pedido a la ruta de intención y devuelve el comando (RF-24)', async () => {
    const fetchMock = respondWith({ status: 'ok', command: { type: 'openProfile' } });
    vi.stubGlobal('fetch', fetchMock);
    const result = await assistantClient.intent(request);
    expect(result).toEqual({ status: 'ok', command: { type: 'openProfile' } });
    expect(fetchMock).toHaveBeenCalledWith(
      ASSISTANT_ROUTES.intent,
      expect.objectContaining({ method: 'POST', body: JSON.stringify(request) }),
    );
  });

  it('conserva la respuesta "none" del servidor', async () => {
    vi.stubGlobal('fetch', respondWith({ status: 'none' }));
    expect(await assistantClient.intent(request)).toEqual({ status: 'none' });
  });

  it('devuelve "unavailable" sin lanzar si la red falla (RF-10)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('sin red');
      }),
    );
    expect(await assistantClient.intent(request)).toEqual({ status: 'unavailable' });
  });

  it('devuelve "unavailable" si la respuesta no es un JSON con estado', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>', { status: 502 })),
    );
    expect(await assistantClient.intent(request)).toEqual({ status: 'unavailable' });
  });

  it('devuelve "unavailable" si el servidor tarda más de 4 s (RNF-01)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(new DOMException('', 'AbortError')),
            );
          }),
      ),
    );
    const pending = assistantClient.intent(request);
    await vi.advanceTimersByTimeAsync(4001);
    expect(await pending).toEqual({ status: 'unavailable' });
  });
});
