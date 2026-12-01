"use client";

import { useEffect, useState } from "react";
import { Tooltip } from "../ui/feedback";
import { Icon } from "../ui/Icon";
import styles from "./detail.module.css";

/** Copia un valor al portapapeles con confirmación visual y anunciada. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
  };

  const tip = status === "copied" ? "¡Copiado!" : status === "error" ? "No se pudo copiar" : label;

  return (
    <Tooltip text={tip}>
      <button
        type="button"
        className={`${styles.copyButton} ${status === "copied" ? styles.copied : ""}`}
        onClick={copy}
        aria-label={label}
      >
        <Icon name={status === "copied" ? "check" : "copy"} size={17} />
      </button>
      <span className="visually-hidden" role="status" aria-live="polite">
        {status === "copied" ? "Código copiado al portapapeles" : status === "error" ? "No se pudo copiar el código" : ""}
      </span>
    </Tooltip>
  );
}
