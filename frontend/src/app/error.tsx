"use client";

import { Button } from "@/components/ui/Button";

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
    <main
      style={{ display: "grid", placeItems: "center", minHeight: "100vh", padding: 24, textAlign: "center" }}
    >
      <div style={{ maxWidth: 440 }}>
        <h1 style={{ fontSize: 22, color: "var(--navy-950)", marginBottom: 8 }}>
          Servicio no disponible
        </h1>
        <p style={{ color: "var(--gray-600)", marginBottom: 18 }}>
          No fue posible comunicarse con el servicio del catálogo. Intente nuevamente en unos momentos.
        </p>
        <Button type="button" variant="primary" onClick={reset}>
          Reintentar
        </Button>
        {error.digest && (
          <p className="mono" style={{ marginTop: 14, fontSize: 12, color: "var(--gray-500)" }}>
            Referencia: {error.digest}
          </p>
        )}
      </div>
    </main>
  );
}
