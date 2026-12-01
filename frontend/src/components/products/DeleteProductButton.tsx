"use client";

import { useState, useTransition } from "react";
import { deleteProductAction } from "@/app/(app)/products/actions";
import { Button } from "../ui/Button";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { Tooltip } from "../ui/feedback";
import { Icon } from "../ui/Icon";

export function DeleteProductButton({
  productId,
  productName,
  upcCode,
  compact = false,
}: {
  productId: number;
  productName: string;
  upcCode: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const confirm = () => {
    setError(undefined);
    startTransition(async () => {
      // Si la eliminación es exitosa, la acción redirige al listado.
      const result = await deleteProductAction(productId);
      setError(result.error);
    });
  };

  return (
    <>
      {compact ? (
        <Tooltip text="Eliminar" align="end">
          <Button
            type="button"
            variant="dangerGhost"
            size="sm"
            iconOnly
            aria-label={`Eliminar ${productName}`}
            onClick={() => setOpen(true)}
          >
            <Icon name="trash" />
          </Button>
        </Tooltip>
      ) : (
        <Button
          type="button"
          variant="dangerOutline"
          aria-label={`Eliminar ${productName}`}
          onClick={() => setOpen(true)}
        >
          <Icon name="trash" />
          Eliminar
        </Button>
      )}
      <ConfirmDialog
        open={open}
        title="¿Eliminar este producto?"
        description={
          <>
            Se eliminará <strong>{productName}</strong> (UPC <span className="mono">{upcCode}</span>)
            del catálogo. Esta acción no se puede deshacer.
          </>
        }
        confirmLabel="Eliminar producto"
        pending={pending}
        error={error}
        onConfirm={confirm}
        onCancel={() => {
          setOpen(false);
          setError(undefined);
        }}
      />
    </>
  );
}
