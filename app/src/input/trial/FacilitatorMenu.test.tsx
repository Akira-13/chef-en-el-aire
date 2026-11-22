// Menú oculto del facilitador: se abre con 5 toques en la esquina y lleva a cada modo prueba.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FacilitatorMenu } from './FacilitatorMenu';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLElement;
let root: Root;

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="where">{`${pathname}${search}`}</output>;
}

function render(initial = '/receta/REC-001'): void {
  act(() =>
    root.render(
      <MemoryRouter initialEntries={[initial]}>
        <FacilitatorMenu />
        <Where />
      </MemoryRouter>,
    ),
  );
}

const where = () => container.querySelector('[data-testid="where"]')?.textContent;
const bar = () => document.querySelector('nav[aria-label="Modo facilitador"]');

function tap(x: number, y: number): void {
  act(() => {
    document.dispatchEvent(
      new MouseEvent('pointerdown', { clientX: x, clientY: y, bubbles: true, cancelable: true }),
    );
  });
}

function button(name: string): HTMLButtonElement {
  const found = [...document.querySelectorAll('nav button')].find((b) => b.textContent === name);
  if (!found) throw new Error(`No hay botón «${name}»`);
  return found as HTMLButtonElement;
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('menú oculto del facilitador', () => {
  it('no se ve mientras nadie lo abre', () => {
    render();
    expect(bar()).toBeNull();
    tap(10, 10);
    tap(10, 10);
    expect(bar()).toBeNull();
  });

  it('aparece con 5 toques en la esquina superior izquierda', () => {
    render();
    for (let i = 0; i < 5; i++) tap(12, 12);
    expect(bar()).not.toBeNull();
    expect(bar()?.textContent).toContain('Prueba de voz');
    expect(bar()?.textContent).toContain('Prueba de gestos');
    expect(bar()?.textContent).toContain('Métricas');
  });

  it('no aparece si los toques son en otra parte de la pantalla', () => {
    render();
    for (let i = 0; i < 5; i++) tap(200, 300);
    expect(bar()).toBeNull();
  });

  it('Alt+Mayús+F lo abre y lo cierra en la computadora', () => {
    render();
    const press = () =>
      act(() => {
        document.dispatchEvent(
          new KeyboardEvent('keydown', { code: 'KeyF', altKey: true, shiftKey: true }),
        );
      });
    press();
    expect(bar()).not.toBeNull();
    press();
    expect(bar()).toBeNull();
  });

  it('cada botón abre su prueba en el Inicio', () => {
    render();
    for (let i = 0; i < 5; i++) tap(12, 12);

    act(() => button('Prueba de voz').click());
    expect(where()).toBe('/?prueba=voz');
    expect(button('Prueba de voz').getAttribute('aria-pressed')).toBe('true');

    act(() => button('Prueba de gestos').click());
    expect(where()).toBe('/?prueba=gestos');

    act(() => button('Métricas').click());
    expect(where()).toBe('/?prueba=metricas');
  });

  it('conserva la semilla al cambiar de prueba', () => {
    render('/?prueba=voz&semilla=7');
    expect(bar()).not.toBeNull();
    act(() => button('Prueba de gestos').click());
    expect(where()).toBe('/?prueba=gestos&semilla=7');
  });

  it('«Salir» quita la prueba de la dirección y esconde el menú', () => {
    render('/?prueba=metricas&semilla=3');
    act(() => button('Salir').click());
    expect(where()).toBe('/');
    expect(bar()).toBeNull();
  });

  it('«Salir» no mueve al facilitador de la pantalla donde está si no hay prueba abierta', () => {
    render('/perfil');
    for (let i = 0; i < 5; i++) tap(12, 12);
    act(() => button('Salir').click());
    expect(where()).toBe('/perfil');
    expect(bar()).toBeNull();
  });
});
