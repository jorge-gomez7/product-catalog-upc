import { LinkButton } from "../ui/Button";
import { Panel } from "../ui/Panel";
import { EmptyState } from "./EmptyState";

/** Vista para operaciones no permitidas por el rol (la API también responde 403). */
export function Forbidden() {
  return (
    <Panel flush>
      <EmptyState
        icon="lock"
        title="Acceso restringido"
        actions={
          <LinkButton href="/products" variant="secondary">
            Volver al catálogo
          </LinkButton>
        }
      >
        Su rol tiene acceso de solo consulta. Las operaciones de creación, edición y eliminación
        están reservadas a administradores.
      </EmptyState>
    </Panel>
  );
}
