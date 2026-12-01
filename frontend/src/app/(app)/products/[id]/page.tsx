import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Notice } from "@/components/layout/Notice";
import { PageHeader } from "@/components/layout/PageHeader";
import { AuditPanel } from "@/components/products/AuditPanel";
import { DeleteProductButton } from "@/components/products/DeleteProductButton";
import { PRECISION_EXPLANATION, PrecisionBadge } from "@/components/products/PrecisionBadge";
import { productName } from "@/components/products/ProductTable";
import { LinkButton } from "@/components/ui/Button";
import { Alert } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/Icon";
import { Panel } from "@/components/ui/Panel";
import { isNoticeKind } from "@/lib/notice";
import { parseProductId } from "@/lib/product-id";
import { getProduct } from "@/lib/server/catalog";
import { isAdmin, requireUser } from "@/lib/server/dal";
import styles from "@/components/products/detail.module.css";

export const metadata: Metadata = { title: "Detalle de producto" };

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const user = await requireUser();
  const id = parseProductId((await params).id);
  const product = id ? await getProduct(id) : null;
  if (!product) notFound();

  const { notice } = await searchParams;
  const canManage = isAdmin(user);

  return (
    <>
      {isNoticeKind(notice) && <Notice kind={notice} />}
      <PageHeader
        back={{ href: "/products", label: "Volver al listado" }}
        eyebrow={`Producto #${product.id}`}
        title={productName(product)}
        actions={
          canManage && (
            <>
              <LinkButton href={`/products/${product.id}/edit`} variant="primary">
                <Icon name="edit" />
                Editar
              </LinkButton>
              <DeleteProductButton
                productId={product.id}
                productName={productName(product)}
                upcCode={product.upcCode}
              />
            </>
          )
        }
      />

      <div className={styles.grid}>
        <div className={styles.stack}>
          {product.upcPrecisionLoss && (
            <Alert tone="warning" title="Código UPC no verificable">
              {PRECISION_EXPLANATION}{" "}
              {canManage
                ? "Corrija el código con el valor real para retirar esta advertencia."
                : "Un administrador debe corregirlo con el valor real."}
            </Alert>
          )}

          <Panel title="Información del producto">
            <dl className={styles.list}>
              <dt>Código UPC</dt>
              <dd className={styles.upcValue}>
                <span className={styles.upcCode}>{product.upcCode}</span>
                {product.upcPrecisionLoss && <PrecisionBadge />}
              </dd>
              <dt>Descripción</dt>
              <dd>
                {product.upcDescription ?? <span className={styles.muted}>Sin descripción</span>}
              </dd>
              <dt>Categoría</dt>
              <dd className="mono">{product.categoryCode}</dd>
              <dt>Subcategoría</dt>
              <dd className="mono">{product.subCategoryCode}</dd>
            </dl>
          </Panel>
        </div>

        <AuditPanel product={product} />
      </div>
    </>
  );
}
