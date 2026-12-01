"use client";

import { useEffect, useState } from "react";
import { NOTICE_MESSAGES, type NoticeKind } from "@/lib/notice";
import { Icon } from "../ui/Icon";
import styles from "./Notice.module.css";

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
    const timer = setTimeout(() => setVisible(false), 5000);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className={styles.toast} role="status" aria-live="polite">
      <Icon name="check" size={18} />
      <span>{NOTICE_MESSAGES[kind]}</span>
      <button
        type="button"
        className={styles.close}
        onClick={() => setVisible(false)}
        aria-label="Cerrar notificación"
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  );
}
