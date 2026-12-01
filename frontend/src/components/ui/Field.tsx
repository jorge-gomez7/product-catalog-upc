import type { ReactNode } from "react";
import styles from "./Field.module.css";
import { Icon, type IconName } from "./Icon";

export const controlClass = styles.control;

/**
 * Campo de formulario accesible: etiqueta asociada, ayuda y error vinculados
 * mediante `aria-describedby` (los ids siguen la convención `${id}-hint|error`).
 */
export function Field({
  id,
  label,
  required,
  optional,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  /** Muestra la marca "Opcional" junto a la etiqueta. */
  optional?: boolean;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.field}>
      <div className={styles.labelRow}>
        <label htmlFor={id} className={styles.label}>
          {label}
          {required && (
            <span className={styles.required} aria-hidden="true">
              *
            </span>
          )}
        </label>
        {optional && <span className={styles.optional}>Opcional</span>}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className={styles.error}>
          <Icon name="alertCircle" size={14} />
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className={styles.hint}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/** Envoltorio que añade un icono decorativo al inicio de un control. */
export function ControlIcon({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <span className={styles.withIcon}>
      <Icon name={icon} size={17} />
      {children}
    </span>
  );
}

/** Atributos ARIA del control según su estado de error. */
export function describedBy(id: string, error?: string, hasHint = false) {
  return {
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": error ? `${id}-error` : hasHint ? `${id}-hint` : undefined,
  };
}
