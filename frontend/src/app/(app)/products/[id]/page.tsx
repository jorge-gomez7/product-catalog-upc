import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Notice } from "@/components/layout/Notice";
import { PageHeader } from "@/components/layout/PageHeader";
import { AuditPanel } from "@/components/products/AuditPanel";
import { CopyButton } from "@/components/products/CopyButton";
import { DeleteProductButton } from "@/components/products/DeleteProductButton";
import { PRECISION_EXPLANATION } from "@/components/products/PrecisionBadge";
import { productName } from "@/components/products/ProductTable";
import { UpcBarcode } from "@/components/products/UpcBarcode";
import { LinkButton } from "@/components/ui/Button";
import { Badge } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/Icon";
import { isNoticeKind } from "@/lib/notice";
import { parseProductId } from "@/lib/product-id";
import { getProduct } from "@/lib/server/catalog";
import { isAdmin, requireUser } from "@/lib/server/dal";
import { analyzeUpc } from "@/lib/upc";
import styles from "@/components/products/detail.module.css";

export const metadata: Metadata = { title: "Detalle de producto" };

function Check({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.check}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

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
  const name = productName(product);
  const integrity = analyzeUpc(product.upcCode, product.upcPrecisionLoss);
  const fix = canManage
    ? "Corrija el código con el valor real para retirar la advertencia."
    : "Un administrador debe corregirlo con el valor real.";

  return (
    <>
      {isNoticeKind(notice) && <Notice kind={notice} />}
      <PageHeader
        breadcrumbs={[{ label: "Catálogo", href: "/products" }, { label: `Producto ${product.id}` }]}
        title={name}
        description={product.upcDescription ? undefined : "Este producto no tiene descripción registrada."}
        actions={
          canManage && (
            <>
              <LinkButton href={`/products/${product.id}/edit`} variant="secondary">
                <Icon name="edit" />
                Editar
              </LinkButton>
              <DeleteProductButton productId={product.id} productName={name} upcCode={product.upcCode} />
            </>
          )
        }
      />

      <div className={styles.grid}>
        <section className={styles.card} aria-labelledby="upc-heading">
          <div className={styles.identity}>
            <div className={`${styles.barcodeTile} ${integrity.barcodeAllowed ? "" : styles.barcodeMuted}`}>
              {integrity.barcodeAllowed ? (
                <UpcBarcode upc={product.upcCode} className={styles.barcode} />
              ) : (
                <>
                  <Icon name="barcode" size={28} strokeWidth={1.5} />
                  <span className={styles.barcodeCaption}>Código de barras no generado</span>
                </>
              )}
            </div>

            <div className={styles.identityBody}>
              <h2 id="upc-heading" className={styles.label}>
                Código UPC
              </h2>
              <div className={styles.upcRow}>
                <span className={styles.upcCode}>{product.upcCode}</span>
                <CopyButton value={product.upcCode} label="Copiar código UPC" />
                {integrity.precisionLost && (
                  <Badge tone="warning">
                    <Icon name="warning" size={13} />
                    Precisión comprometida
                  </Badge>
                )}
                {integrity.checkDigit === "invalid" && (
                  <Badge tone="warning">
                    <Icon name="warning" size={13} />
                    Dígito verificador no coincide
                  </Badge>
                )}
              </div>

              <dl className={styles.meta}>
                <div>
                  <dt>Clasificación</dt>
                  <dd className={styles.path}>
                    <span className={styles.categoryChip}>{product.categoryCode}</span>
                    <Icon name="chevronRight" size={13} label="subcategoría" />
                    <span className={styles.subcategoryChip}>{product.subCategoryCode}</span>
                  </dd>
                </div>
                <div>
                  <dt>Identificador</dt>
                  <dd className="mono">{product.id}</dd>
                </div>
              </dl>
            </div>
          </div>

          <div id="verificacion" className={styles.integrity}>
            <h3 className={styles.integrityTitle}>
              <Icon name="shield" size={15} />
              Integridad del código
            </h3>
            <dl className={styles.checks}>
              <Check label="Formato">
                <Badge tone="success">
                  <Icon name="check" size={13} />
                  12 dígitos numéricos
                </Badge>
              </Check>
              <Check label="Precisión de origen">
                {integrity.precisionLost ? (
                  <Badge tone="warning">
                    <Icon name="warning" size={13} />
                    Comprometida
                  </Badge>
                ) : (
                  <Badge tone="success">
                    <Icon name="check" size={13} />
                    Completa
                  </Badge>
                )}
              </Check>
              <Check label="Dígito verificador">
                {integrity.checkDigit === "valid" && (
                  <Badge tone="success">
                    <Icon name="check" size={13} />
                    Válido
                  </Badge>
                )}
                {integrity.checkDigit === "invalid" && (
                  <Badge tone="warning">
                    <Icon name="warning" size={13} />
                    No coincide
                  </Badge>
                )}
                {integrity.checkDigit === "unknown" && <Badge tone="neutral">No evaluable</Badge>}
              </Check>
            </dl>

            {integrity.precisionLost && (
              <p className={styles.note} role="note">
                <Icon name="info" size={15} />
                <span>
                  {PRECISION_EXPLANATION} Por eso tampoco se evalúa el dígito verificador. {fix}
                </span>
              </p>
            )}
            {integrity.checkDigit === "invalid" && (
              <p className={styles.note} role="note">
                <Icon name="info" size={15} />
                <span>
                  El último dígito no coincide con el calculado según UPC-A; el código podría contener un
                  error de captura. {fix}
                </span>
              </p>
            )}
            <p className={styles.disclaimer}>
              Estas comprobaciones se calculan a partir del código; no confirman que esté registrado ante GS1.
            </p>
          </div>
        </section>

        <AuditPanel product={product} />
      </div>
    </>
  );
}
