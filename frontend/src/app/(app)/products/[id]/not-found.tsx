import { EmptyState } from "@/components/products/EmptyState";
import { LinkButton } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";

export default function ProductNotFound() {
  return (
    <Panel flush>
      <EmptyState
        icon="search"
        title="El producto no existe"
        actions={
          <LinkButton href="/products" variant="secondary">
            Volver al catálogo
          </LinkButton>
        }
      >
        El producto solicitado no se encuentra en el catálogo; puede haber sido eliminado.
      </EmptyState>
    </Panel>
  );
}
