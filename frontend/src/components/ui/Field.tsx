import type { ReactNode } from "react";
import styles from "./Field.module.css";
import { Icon } from "./Icon";

export const controlClass = styles.control;

/**
 * Campo de formulario accesible: etiqueta asociada, ayuda y error vinculados
 * mediante `aria-describedby` (los ids siguen la convención `${id}-hint|error`).
 */
export function Field({
  id,
  label,
  required,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {required && (
          <span className={styles.required} aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className={styles.error}>
          <Icon name="warning" size={14} />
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

/** Atributos ARIA del control según su estado de error. */
export function describedBy(id: string, error?: string, hasHint = false) {
  return {
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": error ? `${id}-error` : hasHint ? `${id}-hint` : undefined,
  };
}
