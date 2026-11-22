// Menú oculto del facilitador para abrir los modos prueba desde el teléfono sin escribir la URL.
// Se abre con 5 toques seguidos en la esquina superior izquierda (o Alt+Mayús+F en la computadora)
// y se queda visible hasta pulsar «Salir». Los participantes no tienen por qué verlo.

import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Button } from '../../ui';
import styles from './trial.module.css';
import { createTapDetector } from './tapDetector';

const TRIALS = [
  { id: 'voz', label: 'Prueba de voz' },
  { id: 'gestos', label: 'Prueba de gestos' },
  { id: 'metricas', label: 'Métricas' },
] as const;

export function FacilitatorMenu() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const active = params.get('prueba');

  useEffect(() => {
    const detector = createTapDetector();
    const onTap = (event: PointerEvent) => {
      if (detector.register(event.clientX, event.clientY, Date.now())) setOpen(true);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey && event.shiftKey && event.code === 'KeyF') setOpen((value) => !value);
    };
    // En captura, para contar el toque aunque el elemento de debajo lo atienda.
    document.addEventListener('pointerdown', onTap, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onTap, true);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  if (!open && !active) return null;

  // Las pruebas se miden en el Inicio: los comandos ahí no mueven la pantalla.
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
