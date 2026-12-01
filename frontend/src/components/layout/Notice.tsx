"use client";

import { useEffect, useState } from "react";
import { NOTICE_MESSAGES, type NoticeKind } from "@/lib/notice";
import { Icon } from "../ui/Icon";
import styles from "./Notice.module.css";

const DURATION_MS = 5000;

/**
 * Notificación de confirmación tras una operación. Se anuncia a lectores de
 * pantalla, se descarta sola y limpia el parámetro `notice` de la URL.
 */
export function Notice({ kind }: { kind: NoticeKind }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    // Limpia ?notice= sin navegar (una navegación volvería a renderizar sin el aviso).
    const url = new URL(window.location.href);
    url.searchParams.delete("notice");
    window.history.replaceState(window.history.state, "", url);
    const timer = setTimeout(() => setVisible(false), DURATION_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className={styles.toast} role="status" aria-live="polite">
      <span className={styles.icon}>
        <Icon name="check" size={16} strokeWidth={2.25} />
      </span>
      <div className={styles.text}>
        <p className={styles.title}>Operación completada</p>
        <p className={styles.message}>{NOTICE_MESSAGES[kind]}</p>
      </div>
      <button
        type="button"
        className={styles.close}
        onClick={() => setVisible(false)}
        aria-label="Cerrar notificación"
      >
        <Icon name="x" size={15} />
      </button>
      <span className={styles.progress} style={{ animationDuration: `${DURATION_MS}ms` }} aria-hidden="true" />
    </div>
  );
}
