import Link from "next/link";
import { formatDate, formatDateTime } from "@/lib/format";
import type { Product } from "@/lib/types";
import { LinkButton } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { DeleteProductButton } from "./DeleteProductButton";
import { PrecisionIcon } from "./PrecisionBadge";
import styles from "./products.module.css";

export function productName(product: Product): string {
  return product.upcDescription ?? `Producto ${product.upcCode}`;
}

export function ProductTable({ products, canManage }: { products: Product[]; canManage: boolean }) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className="visually-hidden">Productos del catálogo</caption>
        <thead>
          <tr>
            <th scope="col">Descripción</th>
            <th scope="col">Código UPC</th>
            <th scope="col">Categoría</th>
            <th scope="col">Subcategoría</th>
            <th scope="col">Alta</th>
            <th scope="col">Modificación</th>
            <th scope="col">
              <span className="visually-hidden">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id}>
              <td className={styles.description} data-label="Descripción">
                <Link href={`/products/${product.id}`}>
                  {product.upcDescription ?? <span className={styles.muted}>Sin descripción</span>}
                </Link>
              </td>
              <td data-label="UPC">
                <span className={styles.upcCell}>
                  <span className={styles.code}>{product.upcCode}</span>
                  {product.upcPrecisionLoss && <PrecisionIcon />}
                </span>
              </td>
              <td data-label="Categoría">{product.categoryCode}</td>
              <td data-label="Subcategoría">{product.subCategoryCode}</td>
              <td data-label="Alta" className={styles.date}>
                <time dateTime={product.dateAdded} title={formatDateTime(product.dateAdded)}>
                  {formatDate(product.dateAdded)}
                </time>
              </td>
              <td data-label="Modificación" className={styles.date}>
                <time dateTime={product.updatedDate} title={formatDateTime(product.updatedDate)}>
                  {formatDate(product.updatedDate)}
                </time>
              </td>
              <td data-label="Acciones" className={styles.actionsCell}>
                <span className={styles.rowActions}>
                  <LinkButton
                    href={`/products/${product.id}`}
                    variant="ghost"
                    size="sm"
                    iconOnly
                    aria-label={`Ver detalle de ${productName(product)}`}
                    title="Ver detalle"
                  >
                    <Icon name="eye" />
                  </LinkButton>
                  {canManage && (
                    <>
                      <LinkButton
                        href={`/products/${product.id}/edit`}
                        variant="ghost"
                        size="sm"
                        iconOnly
                        aria-label={`Editar ${productName(product)}`}
                        title="Editar"
                      >
                        <Icon name="edit" />
                      </LinkButton>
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
