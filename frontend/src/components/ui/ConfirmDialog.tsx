"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./Button";
import styles from "./ConfirmDialog.module.css";
import { Alert } from "./feedback";
import { Icon } from "./Icon";

/**
 * Diálogo de confirmación sobre <dialog> nativo: modal real, foco atrapado,
 * cierre con Escape y retorno del foco al disparador (comportamiento del navegador).
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  pending,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  pending: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onCancel();
      }}
    >
      <div className={styles.body}>
        <span className={styles.iconWrap}>
          <Icon name="trash" size={18} />
        </span>
        <div>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <div id={descriptionId} className={styles.description}>
            {description}
          </div>
        </div>
      </div>
      {error && (
        <div className={styles.error}>
          <Alert tone="error" live>
            {error}
          </Alert>
        </div>
      )}
      <div className={styles.footer}>
        <Button type="button" variant="secondary" onClick={onCancel} disabled={pending} autoFocus>
          Cancelar
        </Button>
        <Button type="button" variant="danger" onClick={onConfirm} loading={pending}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
