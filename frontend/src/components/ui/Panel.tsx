import type { ReactNode } from "react";
import styles from "./Panel.module.css";

export function Panel({
  title,
  subtitle,
  actions,
  children,
  flush = false,
  as: Tag = "section",
}: {
  title?: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  /** Sin relleno interno (p. ej. para tablas). */
  flush?: boolean;
  as?: "section" | "div" | "fieldset";
}) {
  return (
    <Tag className={styles.panel}>
      {(title || actions) && (
        <div className={styles.header}>
          <div>
            {title && <h2 className={styles.title}>{title}</h2>}
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      {flush ? children : <div className={styles.body}>{children}</div>}
    </Tag>
  );
}
