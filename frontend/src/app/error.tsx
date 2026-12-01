"use client";

import { EmptyState } from "@/components/products/EmptyState";
import { Button } from "@/components/ui/Button";
import { BrandMark } from "@/components/ui/BrandMark";
import { Icon } from "@/components/ui/Icon";
import styles from "@/components/products/states.module.css";

/**
 * Límite de error raíz: captura fallos del layout autenticado (p. ej. la API no
 * responde al validar la sesión). No expone detalles técnicos.
 */
export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className={styles.fullPage}>
      <div>
        <span className={styles.fullBrand}>
          <span className={styles.fullBrandMark}>
            <BrandMark size={20} />
          </span>
          Catálogo UPC
        </span>
        <div className={styles.fullCard}>
          <EmptyState
            icon="serverOff"
            tone="danger"
            title="Servicio no disponible"
            actions={
              <Button type="button" variant="primary" onClick={reset}>
                <Icon name="refresh" />
                Reintentar
              </Button>
            }
          >
            No fue posible comunicarse con el servicio del catálogo. Intente nuevamente en unos
            momentos.
            {error.digest && (
              <>
                <br />
                <span className={styles.reference}>Referencia: {error.digest}</span>
              </>
            )}
          </EmptyState>
        </div>
      </div>
    </main>
  );
}
