import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { whenIdleAfterPaint } from './whenIdle';

let frames: FrameRequestCallback[] = [];
let idles: IdleRequestCallback[] = [];

function flushFrame(): void {
  const pending = frames;
  frames = [];
  pending.forEach((cb) => cb(0));
}

beforeEach(() => {
  frames = [];
  idles = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal('cancelAnimationFrame', () => {
    frames = [];
  });
  vi.stubGlobal('requestIdleCallback', (cb: IdleRequestCallback) => idles.push(cb));
  vi.stubGlobal('cancelIdleCallback', () => {
    idles = [];
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('whenIdleAfterPaint', () => {
  it('espera el primer pintado y luego un momento libre', () => {
    const run = vi.fn();
    whenIdleAfterPaint(run);
    flushFrame();
    expect(idles).toHaveLength(0);
    flushFrame();
    expect(run).not.toHaveBeenCalled();
    idles[0]!({ didTimeout: false, timeRemaining: () => 10 });
    expect(run).toHaveBeenCalledOnce();
  });

  it('cancelado antes de tiempo no carga nada', () => {
    const run = vi.fn();
    const cancel = whenIdleAfterPaint(run);
    flushFrame();
    flushFrame();
    cancel();
    idles.forEach((cb) => cb({ didTimeout: false, timeRemaining: () => 10 }));
    expect(run).not.toHaveBeenCalled();
  });

  it('sin requestIdleCallback (Safari) usa un temporizador corto', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.stubGlobal('requestIdleCallback', undefined);
    const run = vi.fn();
    whenIdleAfterPaint(run);
    flushFrame();
    flushFrame();
    vi.advanceTimersByTime(200);
    expect(run).toHaveBeenCalledOnce();
  });
});
