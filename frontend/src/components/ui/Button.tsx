import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import styles from "./Button.module.css";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dangerOutline" | "dangerGhost";
type Size = "md" | "sm" | "lg";

interface StyleProps {
  variant?: Variant;
  size?: Size;
  iconOnly?: boolean;
}

function classes({ variant = "secondary", size = "md", iconOnly }: StyleProps, extra?: string) {
  return [
    styles.button,
    styles[variant],
    size !== "md" && styles[size],
    iconOnly && styles.iconOnly,
    extra,
  ]
    .filter(Boolean)
    .join(" ");
}

export function Button({
  variant,
  size,
  iconOnly,
  loading = false,
  className,
  children,
  disabled,
  ...props
}: ComponentProps<"button"> & StyleProps & { loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={classes({ variant, size, iconOnly }, className)}
    >
      {loading && <span className={styles.spinner} aria-hidden="true" />}
      {children}
    </button>
  );
}

export function LinkButton({
  variant,
  size,
  iconOnly,
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & StyleProps & { children: ReactNode }) {
  return (
    <Link {...props} className={classes({ variant, size, iconOnly }, className)}>
      {children}
    </Link>
  );
}
