import Link from "next/link";
import { formatDate, formatDateTime } from "@/lib/format";
import type { Product } from "@/lib/types";
import { LinkButton } from "../ui/Button";
import { Tooltip } from "../ui/feedback";
import { Icon } from "../ui/Icon";
import { DeleteProductButton } from "./DeleteProductButton";
import { PrecisionIcon } from "./PrecisionBadge";
import styles from "./catalog.module.css";

export function productName(product: Product): string {
  return product.upcDescription ?? `Producto ${product.upcCode}`;
}

function AuditCell({ iso, user, label }: { iso: string; user: string; label: string }) {
  return (
    <td data-label={label} className={styles.auditCell}>
      <span>
        <time dateTime={iso} title={formatDateTime(iso)}>
          {formatDate(iso)}
        </time>
        <span className={styles.auditUser}>{user}</span>
      </span>
    </td>
  );
}

export function ProductTable({ products, canManage }: { products: Product[]; canManage: boolean }) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className="visually-hidden">Productos del catálogo</caption>
        <thead>
          <tr>
            <th scope="col">Producto</th>
            <th scope="col">Código UPC</th>
            <th scope="col">Categoría</th>
            <th scope="col">Subcategoría</th>
            <th scope="col">Alta</th>
            <th scope="col">Modificación</th>
            <th scope="col" className={styles.actionsHead}>
              Acciones
            </th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id}>
              <td className={styles.productCell} data-label="Producto">
                <Link href={`/products/${product.id}`} className={styles.productLink}>
                  {product.upcDescription ?? <span className={styles.muted}>Sin descripción</span>}
                </Link>
                <span className={styles.productId}>ID {product.id}</span>
              </td>
              <td data-label="Código UPC">
                <span className={styles.upcCell}>
                  <span className={styles.code}>{product.upcCode}</span>
                  {product.upcPrecisionLoss && <PrecisionIcon />}
                </span>
              </td>
              <td data-label="Categoría">
                <span className={styles.category}>{product.categoryCode}</span>
              </td>
              <td data-label="Subcategoría">
                <span className={styles.subcategory}>{product.subCategoryCode}</span>
              </td>
              <AuditCell iso={product.dateAdded} user={product.addedBy} label="Alta" />
              <AuditCell iso={product.updatedDate} user={product.modifiedBy} label="Modificación" />
              <td data-label="Acciones" className={styles.actionsCell}>
                <span className={styles.rowActions}>
                  <Tooltip text="Ver detalle" align="end">
                    <LinkButton
                      href={`/products/${product.id}`}
                      variant="ghost"
                      size="sm"
                      iconOnly
                      className={styles.rowAction}
                      aria-label={`Ver detalle de ${productName(product)}`}
                    >
                      <Icon name="eye" />
                    </LinkButton>
                  </Tooltip>
                  {canManage && (
                    <>
                      <Tooltip text="Editar" align="end">
                        <LinkButton
                          href={`/products/${product.id}/edit`}
                          variant="ghost"
                          size="sm"
                          iconOnly
                          className={styles.rowAction}
                          aria-label={`Editar ${productName(product)}`}
                        >
                          <Icon name="edit" />
                        </LinkButton>
                      </Tooltip>
                      <DeleteProductButton
                        productId={product.id}
                        productName={productName(product)}
                        upcCode={product.upcCode}
                        compact
                      />
                    </>
                  )}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
