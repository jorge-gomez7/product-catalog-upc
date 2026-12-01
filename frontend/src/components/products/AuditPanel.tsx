import { formatDateTime } from "@/lib/format";
import type { Product } from "@/lib/types";
import { Panel } from "../ui/Panel";
import styles from "./detail.module.css";

/** Datos de auditoría (solo lectura: los asigna el backend). */
export function AuditPanel({ product }: { product: Product }) {
  return (
    <Panel title="Auditoría" subtitle="Registrada automáticamente por el sistema">
      <dl className={`${styles.list} ${styles.listStacked}`}>
        <dt>Fecha de alta</dt>
        <dd>
          <time dateTime={product.dateAdded}>{formatDateTime(product.dateAdded)}</time>
          <span className={styles.secondary}>por {product.addedBy}</span>
        </dd>
        <dt>Última modificación</dt>
        <dd>
          <time dateTime={product.updatedDate}>{formatDateTime(product.updatedDate)}</time>
          <span className={styles.secondary}>por {product.modifiedBy}</span>
        </dd>
      </dl>
    </Panel>
  );
}
