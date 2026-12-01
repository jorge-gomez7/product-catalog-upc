"use client";

import Link from "next/link";
import { startTransition, useActionState, useRef, useState, useTransition, type FormEvent } from "react";
import { checkUpcAction, getSubcategoriesAction } from "@/app/(app)/products/actions";
import { formatDateTime } from "@/lib/format";
import {
  DESCRIPTION_MAX,
  normalizeProductInput,
  UPC_PATTERN,
  validateProductInput,
} from "@/lib/product-validation";
import type {
  Category,
  Product,
  ProductField,
  ProductFieldErrors,
  ProductFormState,
  ProductInput,
  Subcategory,
} from "@/lib/types";
import { Button, LinkButton } from "../ui/Button";
import { Alert } from "../ui/feedback";
import { controlClass, describedBy, Field } from "../ui/Field";
import { Panel } from "../ui/Panel";
import styles from "./form.module.css";

type FormAction = (state: ProductFormState, formData: FormData) => Promise<ProductFormState>;

const FIELD_ORDER: ProductField[] = ["upcCode", "upcDescription", "categoryCode", "subCategoryCode"];
const INITIAL_STATE: ProductFormState = { status: "idle" };

export function ProductForm({
  action,
  product,
  categories,
  initialSubcategories,
  currentUsername,
  cancelHref,
}: {
  action: FormAction;
  product?: Product;
  categories: Category[];
  initialSubcategories: Subcategory[];
  currentUsername: string;
  cancelHref: string;
}) {
  const isEdit = product !== undefined;
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);

  const [values, setValues] = useState<ProductInput>({
    upcCode: product?.upcCode ?? "",
    upcDescription: product?.upcDescription ?? "",
    categoryCode: product?.categoryCode ?? "",
    subCategoryCode: product?.subCategoryCode ?? "",
  });
  const [errors, setErrors] = useState<ProductFieldErrors>({});
  const [subcategories, setSubcategories] = useState(initialSubcategories);
  const [loadingSubcategories, startLoadingSubcategories] = useTransition();
  const [duplicateOf, setDuplicateOf] = useState<number>();
  const latestCategory = useRef(values.categoryCode);

  // Errores devueltos por el servidor tras cada envío (estado derivado del último resultado).
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    setErrors(state.fieldErrors ?? {});
  }

  const update = (field: ProductField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (field === "upcCode") setDuplicateOf(undefined);
  };

  const changeCategory = (categoryCode: string) => {
    update("categoryCode", categoryCode);
    // La SubCategoría depende de la Categoría: se limpia y se recarga.
    setValues((current) => ({ ...current, subCategoryCode: "" }));
    setSubcategories([]);
    latestCategory.current = categoryCode;
    if (!categoryCode) return;

    startLoadingSubcategories(async () => {
      const result = await getSubcategoriesAction(categoryCode);
      if (latestCategory.current === categoryCode) setSubcategories(result);
    });
  };

  const checkDuplicate = async () => {
    const upc = values.upcCode.trim();
    if (!UPC_PATTERN.test(upc) || upc === product?.upcCode) return;
    const result = await checkUpcAction(upc, product?.id);
    if (result.taken) setDuplicateOf(result.productId);
  };

  /**
   * Envío manual (sin `<form action>`): evita el reinicio automático del formulario
   * de React 19, que desincroniza los <select> controlados tras un error del servidor.
   */
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clientErrors = validateProductInput(normalizeProductInput(values));
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      const first = FIELD_ORDER.find((field) => clientErrors[field]);
      if (first) document.getElementById(first)?.focus();
      return;
    }
    const formData = new FormData();
    for (const field of FIELD_ORDER) formData.set(field, values[field]);
    startTransition(() => formAction(formData));
  };

  const upcError =
    errors.upcCode ?? (duplicateOf ? "Ya existe un producto con este código UPC." : undefined);
  const upcUnchanged = isEdit && values.upcCode.trim() === product.upcCode;
  const descriptionLength = values.upcDescription.length;

  return (
    <form onSubmit={handleSubmit} noValidate className={styles.form}>
      {state.status === "error" && state.message && (
        <Alert tone="error" title="No se pudo guardar el producto" live>
          {state.message}
        </Alert>
      )}

      <Panel title="Identificación" subtitle="Código UPC y descripción del producto">
        <div className={styles.fields}>
          {isEdit && product.upcPrecisionLoss && (
            <Alert tone={upcUnchanged ? "warning" : "info"}>
              {upcUnchanged
                ? "Este UPC proviene de notación científica y sus últimos dígitos no son verificables. La advertencia se conserva mientras no se corrija el código."
                : "Al guardar, el nuevo código reemplazará al no verificable y la advertencia se retirará."}
            </Alert>
          )}

          <Field
            id="upcCode"
            label="Código UPC"
            required
            hint="12 dígitos numéricos, incluidos los ceros iniciales."
            error={upcError}
          >
            <input
              id="upcCode"
              name="upcCode"
              className={`${controlClass} mono`}
              inputMode="numeric"
              autoComplete="off"
              maxLength={12}
              value={values.upcCode}
              onChange={(e) => update("upcCode", e.target.value.replace(/\s/g, ""))}
              onBlur={checkDuplicate}
              aria-required="true"
              {...describedBy("upcCode", upcError, true)}
            />
          </Field>
          {duplicateOf && (
            <p className={styles.inlineLink}>
              <Link href={`/products/${duplicateOf}`}>Ver el producto que ya usa este código</Link>
            </p>
          )}

          <Field
            id="upcDescription"
            label="Descripción"
            hint={`Opcional · ${descriptionLength}/${DESCRIPTION_MAX} caracteres`}
            error={errors.upcDescription}
          >
            <textarea
              id="upcDescription"
              name="upcDescription"
              className={controlClass}
              rows={3}
              maxLength={DESCRIPTION_MAX}
              value={values.upcDescription}
              onChange={(e) => update("upcDescription", e.target.value)}
              {...describedBy("upcDescription", errors.upcDescription, true)}
            />
          </Field>
        </div>
      </Panel>

      <Panel title="Clasificación" subtitle="La subcategoría debe pertenecer a la categoría elegida">
        <div className={styles.twoColumns}>
          <Field id="categoryCode" label="Categoría" required error={errors.categoryCode}>
            <select
              id="categoryCode"
              name="categoryCode"
              className={controlClass}
              value={values.categoryCode}
              onChange={(e) => changeCategory(e.target.value)}
              aria-required="true"
              {...describedBy("categoryCode", errors.categoryCode)}
            >
              <option value="">Seleccione una categoría</option>
              {categories.map((category) => (
                <option key={category.code} value={category.code}>
                  {category.name ? `${category.code} — ${category.name}` : category.code}
                </option>
              ))}
            </select>
          </Field>

          <Field
            id="subCategoryCode"
            label="Subcategoría"
            required
            hint={
              loadingSubcategories
                ? "Cargando subcategorías…"
                : values.categoryCode
                  ? undefined
                  : "Seleccione primero una categoría."
            }
            error={errors.subCategoryCode}
          >
            <select
              id="subCategoryCode"
              name="subCategoryCode"
              className={controlClass}
              value={values.subCategoryCode}
              onChange={(e) => update("subCategoryCode", e.target.value)}
              disabled={!values.categoryCode || loadingSubcategories}
              aria-required="true"
              aria-busy={loadingSubcategories || undefined}
              {...describedBy("subCategoryCode", errors.subCategoryCode, true)}
            >
              <option value="">Seleccione una subcategoría</option>
              {subcategories.map((sub) => (
                <option key={sub.code} value={sub.code}>
                  {sub.name ? `${sub.code} — ${sub.name}` : sub.code}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Panel>

      <Panel title="Auditoría" subtitle="Solo lectura · el sistema la registra automáticamente">
        <div className={styles.twoColumns}>
          <Field id="audit-added" label="Fecha de alta">
            <input
              id="audit-added"
              className={controlClass}
              readOnly
              value={isEdit ? formatDateTime(product.dateAdded) : "Se asignará al guardar"}
            />
          </Field>
          <Field id="audit-added-by" label="Registrado por">
            <input
              id="audit-added-by"
              className={controlClass}
              readOnly
              value={isEdit ? product.addedBy : currentUsername}
            />
          </Field>
          <Field id="audit-updated" label="Última modificación">
            <input
              id="audit-updated"
              className={controlClass}
              readOnly
              value={isEdit ? formatDateTime(product.updatedDate) : "Se asignará al guardar"}
            />
          </Field>
          <Field id="audit-updated-by" label="Modificado por">
            <input
              id="audit-updated-by"
              className={controlClass}
              readOnly
              value={isEdit ? `${product.modifiedBy} → ${currentUsername} al guardar` : currentUsername}
            />
          </Field>
        </div>
      </Panel>

      <div className={styles.footer}>
        <LinkButton href={cancelHref} variant="secondary">
          Cancelar
        </LinkButton>
        <Button type="submit" variant="primary" loading={pending}>
          {pending ? "Guardando…" : isEdit ? "Guardar cambios" : "Crear producto"}
        </Button>
      </div>
    </form>
  );
}
