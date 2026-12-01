import { Skeleton } from "@/components/ui/feedback";
import { Panel } from "@/components/ui/Panel";
import styles from "@/components/products/detail.module.css";

export default function ProductDetailLoading() {
  return (
    <div aria-busy="true">
      <Skeleton width={180} height={13} style={{ marginBottom: 12 }} />
      <Skeleton width="min(420px, 80%)" height={26} style={{ marginBottom: 20 }} />
      <div className={styles.grid}>
        <div className={styles.card}>
          <div className={styles.identity}>
            <Skeleton width={150} height={92} radius={8} />
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10, justifyContent: "center" }}>
              <Skeleton width={90} height={11} />
              <Skeleton width="min(280px, 100%)" height={28} />
              <Skeleton width="min(240px, 100%)" height={22} />
            </div>
          </div>
          <div className={styles.integrity}>
            <Skeleton width={150} height={13} style={{ marginBottom: 12 }} />
            <div className={styles.checks}>
              {[0, 1, 2].map((n) => (
                <Skeleton key={n} height={56} radius={8} />
              ))}
            </div>
          </div>
        </div>
        <Panel>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} style={{ padding: "6px 0" }}>
              <Skeleton width="45%" height={11} style={{ marginBottom: 6 }} />
              <Skeleton width="75%" />
            </div>
          ))}
        </Panel>
      </div>
      <span className="visually-hidden" role="status">
        Cargando producto…
      </span>
    </div>
  );
}
