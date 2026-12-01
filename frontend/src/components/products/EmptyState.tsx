import type { ReactNode } from "react";
import { Icon, type IconName } from "../ui/Icon";
import styles from "./states.module.css";

export function EmptyState({
  icon = "box",
  tone = "blue",
  title,
  children,
  actions,
}: {
  icon?: IconName;
  tone?: "blue" | "warning" | "danger";
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className={styles.empty} role="status">
      <span className={`${styles.emptyIcon} ${styles[tone]}`}>
        <Icon name={icon} size={24} />
      </span>
      <p className={styles.emptyTitle}>{title}</p>
      {children && <div className={styles.emptyText}>{children}</div>}
      {actions && <div className={styles.emptyActions}>{actions}</div>}
    </div>
  );
}
