import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "../ui/Icon";
import styles from "./PageHeader.module.css";

export interface Crumb {
  label: string;
  href?: string;
}

export function PageHeader({
  title,
  description,
  actions,
  breadcrumbs,
  meta,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumbs?: Crumb[];
  /** Línea secundaria bajo el título (identificadores, insignias). */
  meta?: ReactNode;
}) {
  return (
    <div className={styles.wrap}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Ruta de navegación" className={styles.crumbs}>
          <ol>
            <li>
              <Link href="/products" className={styles.crumbHome} aria-label="Inicio">
                <Icon name="home" size={15} />
              </Link>
            </li>
            {breadcrumbs.map((crumb, i) => {
              const last = i === breadcrumbs.length - 1;
              return (
                <li key={`${crumb.label}-${i}`}>
                  <Icon name="chevronRight" size={14} className={styles.crumbSep} />
                  {crumb.href && !last ? (
                    <Link href={crumb.href}>{crumb.label}</Link>
                  ) : (
                    <span aria-current={last ? "page" : undefined}>{crumb.label}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      )}
      <div className={styles.header}>
        <div className={styles.text}>
          <h1 className={styles.title}>{title}</h1>
          {description && <p className={styles.description}>{description}</p>}
          {meta && <div className={styles.meta}>{meta}</div>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </div>
  );
}
