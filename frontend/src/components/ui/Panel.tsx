import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import styles from "./Panel.module.css";

export function Panel({
  title,
  subtitle,
  icon,
  actions,
  children,
  flush = false,
  as: Tag = "section",
  className,
}: {
  title?: string;
  subtitle?: ReactNode;
  icon?: IconName;
  actions?: ReactNode;
  children: ReactNode;
  /** Sin relleno interno (p. ej. para tablas). */
  flush?: boolean;
  as?: "section" | "div" | "aside";
  className?: string;
}) {
  return (
    <Tag className={[styles.panel, className].filter(Boolean).join(" ")}>
      {(title || actions) && (
        <div className={styles.header}>
          <div className={styles.heading}>
            {icon && (
              <span className={styles.icon}>
                <Icon name={icon} size={17} />
              </span>
            )}
            <div>
              {title && <h2 className={styles.title}>{title}</h2>}
              {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            </div>
          </div>
          {actions}
        </div>
      )}
      {flush ? children : <div className={styles.body}>{children}</div>}
    </Tag>
  );
}
