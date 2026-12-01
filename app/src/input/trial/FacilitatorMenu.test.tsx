// Menú del facilitador: botón «Pruebas» en el Inicio y barra que lleva a cada modo prueba.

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

function render(initial = '/'): void {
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
const bar = () => container.querySelector('nav[aria-label="Modo facilitador"]');
const opener = () =>
  container.querySelector<HTMLButtonElement>('button[aria-label="Abrir el modo facilitador"]');

function button(name: string): HTMLButtonElement {
  const found = [...container.querySelectorAll('nav button')].find((b) => b.textContent === name);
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

describe('menú del facilitador', () => {
  it('en el Inicio hay un botón «Pruebas» y la barra todavía no se ve', () => {
    render('/');
    expect(opener()?.textContent).toBe('Pruebas');
    expect(bar()).toBeNull();
  });

  it('en las demás pantallas no hay botón que estorbe', () => {
    render('/receta/REC-001');
    expect(opener()).toBeNull();
    expect(bar()).toBeNull();
  });

  it('«Pruebas» abre la barra con las tres pruebas y Salir', () => {
    render('/');
    act(() => opener()?.click());
    expect(opener()).toBeNull();
    expect(bar()?.textContent).toContain('Prueba de voz');
    expect(bar()?.textContent).toContain('Prueba de gestos');
    expect(bar()?.textContent).toContain('Métricas');
    expect(bar()?.textContent).toContain('Salir');
  });

  it('Alt+Mayús+F abre y cierra la barra en la computadora', () => {
    render('/perfil');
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
    render('/');
    act(() => opener()?.click());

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

  it('«Salir» quita la prueba de la dirección y vuelve al botón «Pruebas»', () => {
    render('/?prueba=metricas&semilla=3');
    act(() => button('Salir').click());
    expect(where()).toBe('/');
    expect(bar()).toBeNull();
    expect(opener()).not.toBeNull();
  });

  it('«Salir» no mueve al facilitador de la pantalla donde está', () => {
    render('/perfil');
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent('keydown', { code: 'KeyF', altKey: true, shiftKey: true }),
      );
    });
    act(() => button('Salir').click());
    expect(where()).toBe('/perfil');
    expect(bar()).toBeNull();
  });
});
