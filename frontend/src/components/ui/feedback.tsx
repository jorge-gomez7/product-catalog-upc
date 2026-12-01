import type { CSSProperties, ReactNode } from "react";
import styles from "./feedback.module.css";
import { Icon, type IconName } from "./Icon";

type Tone = "neutral" | "navy" | "warning" | "success";

export function Badge({
  tone = "neutral",
  children,
  title,
}: {
  tone?: Tone;
  children: ReactNode;
  title?: string;
}) {
  return (
    <span className={`${styles.badge} ${styles[tone]}`} title={title}>
      {children}
    </span>
  );
}

type AlertTone = "info" | "warning" | "error" | "success";
const ALERT_ICONS: Record<AlertTone, IconName> = {
  info: "info",
  warning: "warning",
  error: "warning",
  success: "check",
};

export function Alert({
  tone = "info",
  title,
  children,
  live = false,
}: {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
  /** Anuncia el contenido a lectores de pantalla al aparecer. */
  live?: boolean;
}) {
  return (
    <div
      className={`${styles.alert} ${styles[tone]}`}
      role={live ? (tone === "error" ? "alert" : "status") : undefined}
    >
      <Icon name={ALERT_ICONS[tone]} size={18} />
      <div>
        {title && <p className={styles.alertTitle}>{title}</p>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}

export function Skeleton({ width = "100%", height = 14, style }: {
  width?: CSSProperties["width"];
  height?: CSSProperties["height"];
  style?: CSSProperties;
}) {
  return <span className={styles.skeleton} style={{ width, height, ...style }} aria-hidden="true" />;
}
