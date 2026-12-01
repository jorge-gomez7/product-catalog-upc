import { Skeleton } from "@/components/ui/feedback";
import { Panel } from "@/components/ui/Panel";

export default function ProductDetailLoading() {
  return (
    <div aria-busy="true">
      <Skeleton width={130} height={14} style={{ marginBottom: 14 }} />
      <Skeleton width={90} height={12} style={{ marginBottom: 8 }} />
      <Skeleton width="min(420px, 80%)" height={26} style={{ marginBottom: 24 }} />
      <Panel>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} style={{ display: "flex", gap: 20, padding: "8px 0" }}>
            <Skeleton width={140} />
            <Skeleton width="40%" />
          </div>
        ))}
      </Panel>
      <span className="visually-hidden" role="status">
        Cargando producto…
      </span>
    </div>
  );
}
