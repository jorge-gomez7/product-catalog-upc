import type { Metadata } from "next";
import { Notice } from "@/components/layout/Notice";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/products/EmptyState";
import { Pagination } from "@/components/products/Pagination";
import { ProductTable } from "@/components/products/ProductTable";
import { PrecisionIcon } from "@/components/products/PrecisionBadge";
import { UpcSearch } from "@/components/products/UpcSearch";
import { LinkButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Panel } from "@/components/ui/Panel";
import { isNoticeKind } from "@/lib/notice";
import { UPC_PATTERN } from "@/lib/product-validation";
import { listProducts, PAGE_SIZE } from "@/lib/server/catalog";
import { isAdmin, requireUser } from "@/lib/server/dal";
import styles from "@/components/products/products.module.css";

export const metadata: Metadata = { title: "Productos" };

type SearchParams = Promise<{ upc?: string; page?: string; notice?: string }>;

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const canManage = isAdmin(user);
  const params = await searchParams;

  const upc = params.upc?.trim() || undefined;
  const upcError =
    upc && !UPC_PATTERN.test(upc) ? "El código UPC debe tener exactamente 12 dígitos numéricos." : undefined;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const result = upcError ? null : await listProducts({ page, upc });
  const hrefFor = (target: number) => {
    const query = new URLSearchParams();
    if (upc) query.set("upc", upc);
    if (target > 1) query.set("page", String(target));
    const qs = query.toString();
    return qs ? `/products?${qs}` : "/products";
  };

  return (
    <>
      {isNoticeKind(params.notice) && <Notice kind={params.notice} />}
      <PageHeader
        eyebrow="Catálogo"
        title="Productos"
        description={
          canManage
            ? "Consulte, registre y mantenga los productos del catálogo."
            : "Consulte los productos del catálogo. Su rol tiene acceso de solo lectura."
        }
        actions={
          canManage && (
            <LinkButton href="/products/new" variant="primary">
              <Icon name="plus" />
              Nuevo producto
            </LinkButton>
          )
        }
      />

      <Panel flush>
        <div className={styles.toolbar}>
          <UpcSearch value={upc} error={upcError} />
          {result && (
            <p className={styles.summary}>
              {upc
                ? `${result.total} resultado${result.total === 1 ? "" : "s"} para el UPC ${upc}`
                : `${result.total} productos en el catálogo`}
              {result.items.some((item) => item.upcPrecisionLoss) && (
                <span className={styles.legend} aria-hidden="true">
                  <PrecisionIcon /> UPC no verificable
                </span>
              )}
            </p>
          )}
        </div>

        {result && result.items.length > 0 && (
          <>
            <ProductTable products={result.items} canManage={canManage} />
            <Pagination
              page={page}
              pageCount={result.pageCount}
              total={result.total}
              pageSize={PAGE_SIZE}
              hrefFor={hrefFor}
            />
          </>
        )}

        {result && result.items.length === 0 && upc && (
          <EmptyState icon="search" title="No se encontró el código UPC">
            No existe ningún producto con el UPC <span className="mono">{upc}</span>.
          </EmptyState>
        )}

        {result && result.items.length === 0 && !upc && page > 1 && (
          <EmptyState
            title="Página fuera de rango"
            actions={
              <LinkButton href="/products" variant="secondary">
                Ir a la primera página
              </LinkButton>
            }
          >
            La página {page} no contiene productos.
          </EmptyState>
        )}

        {result && result.total === 0 && !upc && page === 1 && (
          <EmptyState
            title="El catálogo está vacío"
            actions={
              canManage && (
                <LinkButton href="/products/new" variant="primary">
                  <Icon name="plus" />
                  Registrar el primer producto
                </LinkButton>
              )
            }
          >
            Ejecute la carga inicial o registre productos manualmente.
          </EmptyState>
        )}
      </Panel>
    </>
  );
}
