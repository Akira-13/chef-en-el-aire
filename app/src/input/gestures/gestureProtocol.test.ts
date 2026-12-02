import { describe, expect, it, vi } from 'vitest';
import {
  createWorkerClient,
  type MainToWorker,
  type WorkerLike,
  type WorkerToMain,
} from './gestureProtocol';
import type { GestureFrame } from './interpretGestures';

const FRAME: GestureFrame = { category: 'Open_Palm', wristX: 0.5, wristY: 0.5 };

function fakeWorker() {
  const posted: { message: MainToWorker; transfer?: Transferable[] }[] = [];
  const worker: WorkerLike = {
    postMessage: (message, transfer) => posted.push({ message, transfer }),
    terminate: vi.fn(),
    onmessage: null,
    onerror: null,
  };
  const reply = (data: WorkerToMain) =>
    worker.onmessage?.(new MessageEvent<WorkerToMain>('message', { data }));
  return { worker, posted, reply };
}

function bitmap() {
  return { close: vi.fn() } as unknown as ImageBitmap & { close: ReturnType<typeof vi.fn> };
}

function setup() {
  const fake = fakeWorker();
  const handlers = { onReady: vi.fn(), onResult: vi.fn(), onError: vi.fn() };
  const client = createWorkerClient(fake.worker, handlers);
  return { ...fake, handlers, client };
}

function ready() {
  const s = setup();
  s.reply({ type: 'ready', delegate: 'GPU' });
  return s;
}

const frames = (posted: { message: MainToWorker }[]) =>
  posted.filter(({ message }) => message.type === 'frame');

describe('protocolo del Worker de gestos (RNF-02)', () => {
  it('pide cargar MediaPipe al crearse y no acepta cuadros hasta que esté listo', async () => {
    const { posted, client, handlers, reply } = setup();
    expect(posted[0]!.message).toEqual({ type: 'init' });
    expect(client.idle()).toBe(false);
    const capture = vi.fn(async () => bitmap());
    expect(await client.send(capture, 10)).toBe(false);
    expect(capture).not.toHaveBeenCalled();

    reply({ type: 'ready', delegate: 'CPU' });
    expect(handlers.onReady).toHaveBeenCalledWith('CPU');
    expect(client.idle()).toBe(true);
  });

  it('transfiere el cuadro sin copiarlo', async () => {
    const { posted, client } = ready();
    const frame = bitmap();
    expect(await client.send(async () => frame, 10)).toBe(true);
    expect(frames(posted)).toEqual([
      { message: { type: 'frame', frame, t: 10 }, transfer: [frame] },
    ]);
  });

  it('con un cuadro en vuelo, el nuevo se descarta sin capturarlo', async () => {
    const { posted, client, reply, handlers } = ready();
    await client.send(async () => bitmap(), 10);
    expect(client.idle()).toBe(false);

    const capture = vi.fn(async () => bitmap());
    expect(await client.send(capture, 60)).toBe(false);
    expect(capture).not.toHaveBeenCalled();
    expect(frames(posted)).toHaveLength(1);

    reply({ type: 'result', t: 10, frame: FRAME });
    expect(handlers.onResult).toHaveBeenCalledWith(FRAME, 10);
    expect(client.idle()).toBe(true);
    expect(await client.send(capture, 110)).toBe(true);
    expect(frames(posted)).toHaveLength(2);
  });

  it('el lugar se reserva mientras se captura, que es asíncrono', async () => {
    const { client } = ready();
    let finish!: (frame: ImageBitmap) => void;
    const first = client.send(() => new Promise((resolve) => (finish = resolve)), 10);
    const capture = vi.fn(async () => bitmap());
    expect(await client.send(capture, 60)).toBe(false);
    expect(capture).not.toHaveBeenCalled();
    finish(bitmap());
    expect(await first).toBe(true);
  });

  it('un cuadro que el Worker no pudo analizar libera el lugar sin publicar nada', async () => {
    const { client, reply, handlers } = ready();
    await client.send(async () => bitmap(), 10);
    reply({ type: 'result', t: 10, frame: null });
    expect(handlers.onResult).not.toHaveBeenCalled();
    expect(client.idle()).toBe(true);
  });

  it('si la captura falla, libera el lugar', async () => {
    const { client } = ready();
    expect(
      await client.send(async () => {
        throw new Error('video sin datos');
      }, 10),
    ).toBe(false);
    expect(client.idle()).toBe(true);
  });

  it('stop() con un cuadro en vuelo termina el Worker e ignora su respuesta', async () => {
    const { worker, client, reply, handlers } = ready();
    await client.send(async () => bitmap(), 10);
    client.stop();
    expect(worker.terminate).toHaveBeenCalledOnce();
    reply({ type: 'result', t: 10, frame: FRAME });
    expect(handlers.onResult).not.toHaveBeenCalled();
    expect(client.idle()).toBe(false);
    client.stop();
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it('stop() durante la captura cierra el cuadro y no lo envía', async () => {
    const { posted, client } = ready();
    const frame = bitmap();
    let finish!: (frame: ImageBitmap) => void;
    const pending = client.send(() => new Promise((resolve) => (finish = resolve)), 10);
    client.stop();
    finish(frame);
    expect(await pending).toBe(false);
    expect(frame.close).toHaveBeenCalledOnce();
    expect(frames(posted)).toHaveLength(0);
  });

  it('avisa si MediaPipe no carga o si el Worker falla', () => {
    const { reply, handlers, worker } = setup();
    reply({ type: 'error', detail: 'sin GPU ni CPU' });
    expect(handlers.onError).toHaveBeenCalledWith('sin GPU ni CPU');
    worker.onerror?.(new ErrorEvent('error', { message: 'script roto' }));
    expect(handlers.onError).toHaveBeenLastCalledWith('script roto');
  });
});
