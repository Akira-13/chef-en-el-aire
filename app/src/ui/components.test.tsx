import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { Button, IconButton, Notice, Pill, ProgressBar, SectionCard } from './index';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
let container: HTMLElement;

async function render(element: React.ReactElement) {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root!.render(element));
}

afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
});

describe('Button e IconButton con ícono', () => {
  it('el ícono del botón es decorativo y el nombre lo da el texto (RF-27)', async () => {
    await render(<Button icon="timer">Iniciar pollo</Button>);
    const button = container.querySelector('button')!;
    expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(button.textContent).toBe('Iniciar pollo');
  });

  it('el botón redondo conserva su nombre accesible y mide al menos 44 px (RNF-08)', async () => {
    await render(<IconButton icon="x" aria-label="Salir del modo cocina" size={48} />);
    const button = container.querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('Salir del modo cocina');
    expect(button.querySelector('svg')).not.toBeNull();
    expect(button.style.getPropertyValue('--icon-size')).toBe('48px');
  });
});

describe('Pill', () => {
  it('marca la opción elegida con aria-pressed y un check, no solo con el color (RF-27)', async () => {
    await render(
      <>
        <Pill selected icon="mic">
          Voz
        </Pill>
        <Pill icon="hand">Gestos</Pill>
      </>,
    );
    const [on, off] = [...container.querySelectorAll('button')];
    expect(on!.getAttribute('aria-pressed')).toBe('true');
    expect(off!.getAttribute('aria-pressed')).toBe('false');
    expect(on!.querySelector('svg')).not.toBeNull();
    // Elegida muestra el check en lugar de su ícono propio.
    expect(on!.querySelectorAll('svg')).toHaveLength(1);
  });

  it('avisa al hacer clic', async () => {
    let clicks = 0;
    await render(<Pill onClick={() => clicks++}>20 min</Pill>);
    await act(async () => container.querySelector('button')!.click());
    expect(clicks).toBe(1);
  });
});

describe('ProgressBar', () => {
  it('expone el valor para el lector de pantalla', async () => {
    await render(<ProgressBar value={2} max={7} label="Progreso de la receta" />);
    const bar = container.querySelector('[role="progressbar"]')!;
    expect(bar.getAttribute('aria-valuenow')).toBe('2');
    expect(bar.getAttribute('aria-valuemax')).toBe('7');
    expect(bar.getAttribute('aria-label')).toBe('Progreso de la receta');
    expect((bar.firstElementChild as HTMLElement).style.width).toMatch(/^28\.5/);
  });

  it('no se sale de 0 a 100 %', async () => {
    await render(<ProgressBar value={9} max={7} label="x" />);
    expect(
      (container.querySelector('[role="progressbar"]')!.firstElementChild as HTMLElement).style
        .width,
    ).toBe('100%');
  });
});

describe('Notice', () => {
  it('deja que quien lo usa elija el rol', async () => {
    await render(<Notice role="alert">Escribe tu comentario.</Notice>);
    expect(container.querySelector('p')!.getAttribute('role')).toBe('alert');
  });
});

describe('SectionCard', () => {
  function Demo({ startOpen = false }: { startOpen?: boolean }) {
    const [open, setOpen] = useState(startOpen);
    return (
      <SectionCard
        id="despensa"
        icon="shopping-bag"
        title="Mi despensa"
        summary="5 ingredientes"
        open={open}
        onToggle={() => setOpen(!open)}
      >
        <button type="button">Agregar</button>
      </SectionCard>
    );
  }

  it('cerrada oculta su contenido y lo saca del orden del teclado', async () => {
    await render(<Demo />);
    const toggle = container.querySelector('[aria-expanded]')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('[hidden]')).not.toBeNull();
    expect(container.textContent).toContain('5 ingredientes');
  });

  it('se abre y se cierra con su botón y el botón apunta al contenido', async () => {
    await render(<Demo />);
    const toggle = container.querySelector<HTMLButtonElement>('[aria-expanded]')!;
    const panel = container.querySelector(`[id="${toggle.getAttribute('aria-controls')}"]`)!;
    await act(async () => toggle.click());
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(panel.hasAttribute('hidden')).toBe(false);
    await act(async () => toggle.click());
    expect(panel.hasAttribute('hidden')).toBe(true);
  });

  it('se puede llegar por su ancla', async () => {
    await render(<Demo startOpen />);
    expect(container.querySelector('section#despensa')).not.toBeNull();
  });
});
