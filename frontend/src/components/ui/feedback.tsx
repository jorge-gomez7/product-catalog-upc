import type { CSSProperties, ReactNode } from "react";
import styles from "./feedback.module.css";
import { Icon, type IconName } from "./Icon";

type Tone = "neutral" | "blue" | "warning" | "success" | "danger";

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return <span className={[styles.badge, styles[tone], className].filter(Boolean).join(" ")}>{children}</span>;
}

type AlertTone = "info" | "warning" | "error" | "success";
const ALERT_ICONS: Record<AlertTone, IconName> = {
  info: "info",
  warning: "warning",
  error: "alertCircle",
  success: "checkCircle",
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
      <span className={styles.alertIcon}>
        <Icon name={ALERT_ICONS[tone]} size={18} />
      </span>
      <div className={styles.alertBody}>
        {title && <p className={styles.alertTitle}>{title}</p>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}

export function Skeleton({
  width = "100%",
  height = 14,
  radius,
  style,
}: {
  width?: CSSProperties["width"];
  height?: CSSProperties["height"];
  radius?: CSSProperties["borderRadius"];
  style?: CSSProperties;
}) {
  return (
    <span
      className={styles.skeleton}
      style={{ width, height, borderRadius: radius, ...style }}
      aria-hidden="true"
    />
  );
}

/**
 * Tooltip visual (hover y foco). Es complementario: el nombre accesible del
 * control debe darlo su propio `aria-label` o un texto oculto.
 */
export function Tooltip({
  text,
  align = "center",
  children,
}: {
  text: string;
  align?: "center" | "start" | "end";
  children: ReactNode;
}) {
  const alignClass = align === "end" ? styles.tipEnd : align === "start" ? styles.tipStart : "";
  return (
    <span className={`${styles.tooltip} ${alignClass}`} data-tip={text}>
      {children}
    </span>
  );
}
