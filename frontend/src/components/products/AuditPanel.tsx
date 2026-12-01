import { formatDateTime } from "@/lib/format";
import type { Product } from "@/lib/types";
import { Panel } from "../ui/Panel";
import styles from "./detail.module.css";

/**
 * Los cuatro campos de auditoría que registra el backend (solo lectura).
 * Se presentan como datos, no como un historial de eventos: la API no lo conserva.
 */
export function AuditPanel({ product }: { product: Product }) {
  return (
    <Panel as="aside" icon="clock" title="Auditoría" subtitle="Registrada por el sistema · UTC" className={styles.auditPanel}>
      <dl className={styles.audit}>
        <div>
          <dt>Fecha de alta</dt>
          <dd>
            <time dateTime={product.dateAdded}>{formatDateTime(product.dateAdded)}</time>
          </dd>
        </div>
        <div>
          <dt>Registrado por</dt>
          <dd>{product.addedBy}</dd>
        </div>
        <div>
          <dt>Última modificación</dt>
          <dd>
            <time dateTime={product.updatedDate}>{formatDateTime(product.updatedDate)}</time>
          </dd>
        </div>
        <div>
          <dt>Modificado por</dt>
          <dd>{product.modifiedBy}</dd>
        </div>
      </dl>
    </Panel>
  );
}
