import { Skeleton } from "@/components/ui/feedback";
import { Panel } from "@/components/ui/Panel";

/** Esqueleto del listado mientras se consulta la API. */
export default function ProductsLoading() {
  return (
    <div aria-busy="true" aria-label="Cargando productos">
      <div style={{ marginBottom: 22 }}>
        <Skeleton width={80} height={12} style={{ marginBottom: 8 }} />
        <Skeleton width={180} height={26} style={{ marginBottom: 8 }} />
        <Skeleton width={360} height={14} />
      </div>
      <Panel flush>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--gray-200)" }}>
          <Skeleton width="min(520px, 100%)" height={40} />
        </div>
        <div style={{ padding: "8px 20px" }}>
          {Array.from({ length: 8 }, (_, i) => (
            <div
              key={i}
              style={{ display: "flex", gap: 24, padding: "14px 0", borderBottom: "1px solid var(--gray-100)" }}
            >
              <Skeleton width="30%" />
              <Skeleton width="14%" />
              <Skeleton width="8%" />
              <Skeleton width="10%" />
              <Skeleton width="12%" />
              <Skeleton width="12%" />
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
