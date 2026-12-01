// Componentes básicos de la interfaz. Todos respetan objetivos táctiles ≥ 44 px (RNF-08) y
// usan los tokens de theme/tokens.css.

import { useEffect, useId, useRef } from 'react';
import type { ButtonHTMLAttributes, CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react';
import { Icon, type IconName } from './icons';
import styles from './ui.module.css';

export { ICON_NAMES, Icon, type IconName, type IconProps } from './icons';

export function cx(...names: (string | false | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'timer';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
  variant?: ButtonVariant;
  size?: 'md' | 'lg';
  block?: boolean;
  /** Ícono decorativo antes del texto; el nombre accesible lo da el texto del botón. */
  icon?: IconName;
}

export function Button({
  variant = 'primary',
  size = 'md',
  block = false,
  icon,
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        styles.button,
        styles[variant],
        size === 'lg' && styles.large,
        block && styles.block,
        className,
      )}
      {...props}
    >
      {icon && <Icon name={icon} size={size === 'lg' ? 24 : 20} />}
      {children}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Nombre accesible obligatorio: el contenido suele ser un ícono o emoji. */
  'aria-label': string;
  variant?: 'surface' | 'primary';
  /** Diámetro en px; nunca menor que el objetivo táctil mínimo. */
  size?: number;
  /** Ícono centrado; se usa en lugar de un carácter como contenido. */
  icon?: IconName;
}

export function IconButton({
  variant = 'surface',
  size = 48,
  icon,
  className,
  style,
  type = 'button',
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={cx(styles.iconButton, variant === 'primary' && styles.primary, className)}
      style={{ '--icon-size': `${size}px`, ...style } as CSSProperties}
      {...props}
    >
      {icon ? <Icon name={icon} size={Math.round(size * 0.46)} /> : children}
    </button>
  );
}

export interface PillProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Opción elegida: se rellena y muestra un check, además del color. */
  selected?: boolean;
  /** Ícono antes del texto cuando no está elegida. */
  icon?: IconName;
}

/** Opción seleccionable de un grupo (filtros, canales, tamaños). Usa `aria-pressed`. */
export function Pill({
  selected = false,
  icon,
  className,
  type = 'button',
  children,
  ...props
}: PillProps) {
  const shown = selected ? 'check' : icon;
  return (
    <button type={type} aria-pressed={selected} className={cx(styles.pill, className)} {...props}>
      {shown && <Icon name={shown} size={18} />}
      {children}
    </button>
  );
}

export interface ProgressBarProps extends HTMLAttributes<HTMLDivElement> {
  value: number;
  max: number;
  /** Nombre accesible, por ejemplo «Progreso de la receta». */
  label: string;
}

export function ProgressBar({ value, max, label, className, ...props }: ProgressBarProps) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cx(styles.progress, className)}
      {...props}
    >
      <div className={styles.progressFill} style={{ width: `${percent}%` }} />
    </div>
  );
}

export interface NoticeProps extends HTMLAttributes<HTMLParagraphElement> {
  tone?: 'info' | 'warning';
}

/** Aviso corto con borde lateral. Quien lo use pone `role="status"` o `role="alert"` si cambia. */
export function Notice({ tone = 'info', className, ...props }: NoticeProps) {
  return (
    <p
      className={cx(styles.notice, tone === 'warning' && styles.noticeWarning, className)}
      {...props}
    />
  );
}

export interface SectionCardProps {
  icon: IconName;
  title: string;
  /** Línea de resumen visible con la sección cerrada. */
  summary?: string;
  open: boolean;
  onToggle: () => void;
  /** Id del contenedor, para enlazar desde un ancla (por ejemplo `#despensa`). */
  id?: string;
  children: ReactNode;
}

/**
 * Tarjeta plegable. El estado lo lleva quien la usa (abrir desde un enlace, recordar la sección).
 * Cerrada, su contenido queda oculto y fuera del orden del teclado.
 */
export function SectionCard({
  icon,
  title,
  summary,
  open,
  onToggle,
  id,
  children,
}: SectionCardProps) {
  const panelId = useId();
  return (
    <section id={id} className={styles.sectionCard}>
      <h2 className={styles.sectionHeading}>
        <button
          type="button"
          className={styles.sectionToggle}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
        >
          <span className={styles.sectionIcon}>
            <Icon name={icon} size={22} />
          </span>
          <span className={styles.sectionText}>
            <span className={styles.sectionTitle}>{title}</span>
            {summary && <span className={styles.sectionSummary}>{summary}</span>}
          </span>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={24} />
        </button>
      </h2>
      <div id={panelId} hidden={!open} className={styles.sectionBody}>
        {children}
      </div>
    </section>
  );
}

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Tarjeta "clavada" al tablero, con su chincheta. */
  pinned?: boolean;
}

export function Card({ pinned = false, className, ...props }: CardProps) {
  return <div className={cx(styles.card, pinned && styles.pinned, className)} {...props} />;
}

export type ChipTone = 'neutral' | 'have' | 'missing' | 'substitute' | 'timer';

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: ChipTone;
}

export function Chip({ tone = 'neutral', className, ...props }: ChipProps) {
  return (
    <span className={cx(styles.chip, tone !== 'neutral' && styles[tone], className)} {...props} />
  );
}

export interface ScreenProps {
  /** Título de la pestaña y del historial del navegador (WCAG 2.4.2). */
  title?: string;
  header?: ReactNode;
  footer?: ReactNode;
  /** Fondo crema, de corcho (modo cocina) o primario (celebración). */
  background?: 'cream' | 'cork' | 'primary';
  /** Ocupa justo la pantalla: el pie queda siempre a la vista y solo se desplaza el contenido. */
  fixed?: boolean;
  children: ReactNode;
}

const SCREEN_BACKGROUNDS = {
  cream: styles.bgCream,
  cork: styles.bgCork,
  primary: styles.bgPrimary,
};

const APP_NAME = 'Chef en el Aire';

export function Screen({
  title,
  header,
  footer,
  background = 'cream',
  fixed = false,
  children,
}: ScreenProps) {
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
  }, [title]);

  // Al entrar a una pantalla, el foco pasa a su contenido para el teclado y el lector (RNF-08).
  useEffect(() => {
    main.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className={cx(styles.screen, SCREEN_BACKGROUNDS[background], fixed && styles.fixed)}>
      {header && <header className={styles.screenHeader}>{header}</header>}
      <main ref={main} tabIndex={-1} className={styles.screenMain}>
        {children}
      </main>
      {footer && <footer className={styles.screenFooter}>{footer}</footer>}
    </div>
  );
}
