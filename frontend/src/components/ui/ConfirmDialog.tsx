"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import styles from "./ConfirmDialog.module.css";
import { Alert } from "./feedback";
import { Icon, type IconName } from "./Icon";

/**
 * Diálogo de confirmación sobre <dialog> nativo: modal real, foco atrapado y
 * cierre con Escape. Se monta en `document.body` mediante un portal solo
 * mientras está abierto, para no heredar estilos del lugar donde se invoca
 * (p. ej. `white-space: nowrap` y `text-align: right` de la celda de acciones
 * de la tabla, que provocaban desbordamiento horizontal). Al cerrarse devuelve
 * el foco al elemento que lo abrió.
 */
export function ConfirmDialog({
  open,
  ...props
}: {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  pending: boolean;
  error?: string;
  icon?: IconName;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  // `open` solo pasa a true por una interacción del usuario: `document` existe.
  return open ? createPortal(<DialogContent {...props} />, document.body) : null;
}

function DialogContent({
  title,
  description,
  confirmLabel,
  pending,
  error,
  icon = "trash",
  onConfirm,
  onCancel,
}: {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  pending: boolean;
  error?: string;
  icon?: IconName;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);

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
        <span className={styles.iconWrap} aria-hidden="true">
          <Icon name={icon} size={20} />
        </span>
        <div className={styles.text}>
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
          {!pending && <Icon name="trash" />}
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
