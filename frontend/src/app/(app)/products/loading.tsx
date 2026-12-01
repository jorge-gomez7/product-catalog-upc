import { CatalogStatsSkeleton } from "@/components/products/CatalogStats";
import { Skeleton } from "@/components/ui/feedback";
import { Panel } from "@/components/ui/Panel";

/** Esqueleto del listado mientras se consulta la API (misma geometría que la página). */
export default function ProductsLoading() {
  return (
    <div aria-busy="true" aria-label="Cargando productos">
      <div style={{ marginBottom: 24 }}>
        <Skeleton width={280} height={30} style={{ marginBottom: 10 }} />
        <Skeleton width="min(520px, 90%)" height={14} />
      </div>
      <CatalogStatsSkeleton />
      <Panel flush>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--gray-150)" }}>
          <Skeleton width="min(600px, 100%)" height={42} radius={8} />
        </div>
        <div style={{ padding: "11px 20px", background: "var(--gray-50)", borderBottom: "1px solid var(--border)" }}>
          <Skeleton width="60%" height={12} />
        </div>
        <div style={{ padding: "0 20px" }}>
          {Array.from({ length: 8 }, (_, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 24,
                padding: "16px 0",
                borderBottom: "1px solid var(--gray-150)",
              }}
            >
              <span style={{ width: "26%" }}>
                <Skeleton width="85%" style={{ marginBottom: 6 }} />
                <Skeleton width={40} height={10} />
              </span>
              <Skeleton width="13%" />
              <Skeleton width="7%" height={22} radius={6} />
              <Skeleton width="10%" height={22} radius={6} />
              <Skeleton width="10%" />
              <Skeleton width="10%" />
              <Skeleton width="8%" />
            </div>
          ))}
        </div>
      </Panel>
      <span className="visually-hidden" role="status">
        Cargando productos…
      </span>
    </div>
  );
}
