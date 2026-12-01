import { LinkButton } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { Panel } from "../ui/Panel";
import { EmptyState } from "./EmptyState";

/** Vista para operaciones no permitidas por el rol (la API también responde 403). */
export function Forbidden() {
  return (
    <Panel flush>
      <EmptyState
        icon="lock"
        tone="warning"
        title="Acceso restringido"
        actions={
          <LinkButton href="/products" variant="secondary">
            <Icon name="arrowLeft" />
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
