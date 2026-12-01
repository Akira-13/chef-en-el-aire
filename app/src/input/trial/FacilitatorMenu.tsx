// Menú del facilitador para abrir los modos prueba desde el teléfono sin escribir la URL.
// En el Inicio hay un botón pequeño «Pruebas»; al pulsarlo aparece una barra arriba con cada prueba
// y se queda visible hasta pulsar «Salir». En la computadora también sirve Alt+Mayús+F.

import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { Button } from '../../ui';
import styles from './trial.module.css';

const TRIALS = [
  { id: 'voz', label: 'Prueba de voz' },
  { id: 'gestos', label: 'Prueba de gestos' },
  { id: 'metricas', label: 'Métricas' },
] as const;

export function FacilitatorMenu() {
  const [params, setParams] = useSearchParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const active = params.get('prueba');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey && event.shiftKey && event.code === 'KeyF') setOpen((value) => !value);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  if (!open && !active) {
    // Las pruebas se miden en el Inicio: ahí está el botón; en otras pantallas no estorba.
    if (pathname !== '/') return null;
    return (
      <button
        type="button"
        className={styles.opener}
        aria-label="Abrir el modo facilitador"
        onClick={() => setOpen(true)}
      >
        Pruebas
      </button>
    );
  }

  // Los comandos en el Inicio no mueven la pantalla, por eso las pruebas se abren ahí.
  function openTrial(id: string): void {
    const search = new URLSearchParams({ prueba: id });
    const seed = params.get('semilla');
    if (seed) search.set('semilla', seed);
    navigate({ pathname: '/', search: `?${search}` });
  }

  function leave(): void {
    setOpen(false);
    if (!active) return;
    const next = new URLSearchParams(params);
    next.delete('prueba');
    next.delete('semilla');
    setParams(next, { replace: true });
  }

  return (
    <nav className={styles.bar} aria-label="Modo facilitador">
      <span className={styles.barTitle}>Facilitador</span>
      {TRIALS.map(({ id, label }) => (
        <Button
          key={id}
          variant="secondary"
          className={styles.toggle}
          aria-pressed={active === id}
          onClick={() => openTrial(id)}
        >
          {label}
        </Button>
      ))}
      <Button variant="secondary" onClick={leave}>
        Salir
      </Button>
    </nav>
  );
}
