import { getCatalogStats } from "@/lib/server/catalog";
import { ApiError } from "@/lib/server/api-client";
import { Skeleton } from "../ui/feedback";
import { Icon, type IconName } from "../ui/Icon";
import styles from "./catalog.module.css";

const numberFormat = new Intl.NumberFormat("es");

function Stat({
  icon,
  value,
  label,
  tone = "blue",
  hint,
}: {
  icon: IconName;
  value: number;
  label: string;
  tone?: "blue" | "sky" | "indigo" | "warning";
  hint?: string;
}) {
  return (
    <li className={styles.stat}>
      <span className={`${styles.statIcon} ${styles[`stat_${tone}`]}`}>
        <Icon name={icon} size={19} />
      </span>
      <span className={styles.statText}>
        <span className={styles.statValue}>{numberFormat.format(value)}</span>
        <span className={styles.statLabel}>{label}</span>
        {hint && <span className={styles.statHint}>{hint}</span>}
      </span>
    </li>
  );
}

/** Indicadores compactos del catálogo (datos reales de la API). */
export async function CatalogStats() {
  let stats;
  try {
    stats = await getCatalogStats();
  } catch (error) {
    // Los indicadores son complementarios: si fallan, la tabla sigue disponible.
    if (error instanceof ApiError) return null;
    throw error;
  }

  const share = stats.products > 0 ? Math.round((stats.unverifiable / stats.products) * 100) : 0;

  return (
    <ul className={styles.stats} aria-label="Resumen del catálogo">
      <Stat icon="box" value={stats.products} label="Productos registrados" />
      <Stat icon="tag" value={stats.categories} label="Categorías" tone="sky" />
      <Stat icon="layers" value={stats.subcategories} label="Subcategorías" tone="indigo" />
      <Stat
        icon="warning"
        value={stats.unverifiable}
        label="UPC no verificables"
        tone="warning"
        hint={stats.products > 0 ? `${share}% del catálogo` : undefined}
      />
    </ul>
  );
}

export function CatalogStatsSkeleton() {
  return (
    <ul className={styles.stats} aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className={styles.stat}>
          <Skeleton width={42} height={42} radius={10} />
          <span className={styles.statText}>
            <Skeleton width={48} height={22} style={{ marginBottom: 6 }} />
            <Skeleton width={110} height={12} />
          </span>
        </li>
      ))}
    </ul>
  );
}
