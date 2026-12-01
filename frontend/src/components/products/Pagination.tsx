import Link from "next/link";
import { Icon } from "../ui/Icon";
import styles from "./catalog.module.css";

/** Páginas visibles: primera, última y vecinas de la actual, con elipsis. */
function visiblePages(current: number, total: number): (number | "…")[] {
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  return sorted.flatMap((page, i) => (i > 0 && page - sorted[i - 1] > 1 ? ["…" as const, page] : [page]));
}

export function Pagination({
  page,
  pageCount,
  total,
  pageSize,
  hrefFor,
}: {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  hrefFor: (page: number) => string;
}) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav className={styles.pagination} aria-label="Paginación">
      <p aria-live="polite" className={styles.pageSummary}>
        Mostrando <strong>{from}</strong>–<strong>{to}</strong> de <strong>{total}</strong> productos
      </p>
      {pageCount > 1 && (
        <ul className={styles.pageList}>
          <li>
            <Link
              href={hrefFor(Math.max(1, page - 1))}
              className={`${styles.pageLink} ${styles.pageStep}`}
              aria-label="Página anterior"
              aria-disabled={page <= 1 || undefined}
              tabIndex={page <= 1 ? -1 : undefined}
            >
              <Icon name="chevronLeft" />
              <span className={styles.pageStepLabel}>Anterior</span>
            </Link>
          </li>
          {visiblePages(page, pageCount).map((item, i) =>
            item === "…" ? (
              <li key={`gap-${i}`} className={styles.ellipsis} aria-hidden="true">
                …
              </li>
            ) : (
              <li key={item}>
                <Link
                  href={hrefFor(item)}
                  className={styles.pageLink}
                  aria-label={`Página ${item}`}
                  aria-current={item === page ? "page" : undefined}
                >
                  {item}
                </Link>
              </li>
            ),
          )}
          <li>
            <Link
              href={hrefFor(Math.min(pageCount, page + 1))}
              className={`${styles.pageLink} ${styles.pageStep}`}
              aria-label="Página siguiente"
              aria-disabled={page >= pageCount || undefined}
              tabIndex={page >= pageCount ? -1 : undefined}
            >
              <span className={styles.pageStepLabel}>Siguiente</span>
              <Icon name="chevronRight" />
            </Link>
          </li>
        </ul>
      )}
    </nav>
  );
}
