"use client";

import { EmptyState } from "@/components/products/EmptyState";
import { Button, LinkButton } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";

/**
 * Error inesperado en una ruta autenticada. No se muestra el detalle técnico;
 * el identificador `digest` permite a soporte localizarlo en los logs.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Panel flush>
      <EmptyState
        icon="warning"
        title="No fue posible completar la operación"
        actions={
          <>
            <Button type="button" variant="primary" onClick={reset}>
              Reintentar
            </Button>
            <LinkButton href="/products" variant="secondary">
              Volver al catálogo
            </LinkButton>
          </>
        }
      >
        Ocurrió un problema al comunicarse con el servicio del catálogo. Intente nuevamente en unos
        momentos.
        {error.digest && (
          <>
            <br />
            <span className="mono">Referencia: {error.digest}</span>
          </>
        )}
      </EmptyState>
    </Panel>
  );
}
