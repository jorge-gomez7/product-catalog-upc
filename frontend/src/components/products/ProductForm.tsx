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
import { controlClass, ControlIcon, describedBy, Field } from "../ui/Field";
import { Icon } from "../ui/Icon";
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

      <div className={styles.layout}>
        <section className={styles.card} aria-labelledby="product-form-title">
          <div className={styles.cardHeader}>
            <h2 id="product-form-title" className={styles.cardTitle}>
              Datos del producto
            </h2>
            <p className={styles.legend}>
              Los campos marcados con <span aria-hidden="true">*</span>
              <span className="visually-hidden">asterisco</span> son obligatorios.
            </p>
          </div>

          <div className={styles.cardBody}>
            {isEdit && product.upcPrecisionLoss && (
              <Alert tone={upcUnchanged ? "warning" : "info"}>
                {upcUnchanged
                  ? "Este UPC proviene de notación científica y sus últimos dígitos no son verificables. La advertencia se conserva mientras no se corrija el código."
                  : "Al guardar, el nuevo código reemplazará al no verificable y la advertencia se retirará."}
              </Alert>
            )}

            <fieldset className={styles.group}>
              <legend className={styles.groupTitle}>Identificación</legend>
              <div className={styles.idRow}>
                <div className={styles.upcField}>
                  <Field
                    id="upcCode"
                    label="Código UPC"
                    required
                    hint="12 dígitos, incluidos los ceros iniciales."
                    error={upcError}
                  >
                    <div className={styles.upcInput}>
                      <ControlIcon icon="barcode">
                        <input
                          id="upcCode"
                          name="upcCode"
                          className={`${controlClass} mono`}
                          inputMode="numeric"
                          autoComplete="off"
                          maxLength={12}
                          placeholder="000000000000"
                          value={values.upcCode}
                          onChange={(e) => update("upcCode", e.target.value.replace(/\s/g, ""))}
                          onBlur={checkDuplicate}
                          aria-required="true"
                          {...describedBy("upcCode", upcError, true)}
                        />
                      </ControlIcon>
                      <span
                        className={`${styles.counter} ${values.upcCode.length === 12 ? styles.counterOk : ""}`}
                        aria-hidden="true"
                      >
                        {values.upcCode.length}/12
                      </span>
                    </div>
                  </Field>
                  {duplicateOf && (
                    <p className={styles.inlineLink}>
                      <Link href={`/products/${duplicateOf}`}>Ver el producto que ya usa este código →</Link>
                    </p>
                  )}
                </div>

                <Field
                  id="upcDescription"
                  label="Descripción"
                  optional
                  hint={`${descriptionLength}/${DESCRIPTION_MAX} caracteres`}
                  error={errors.upcDescription}
                >
                  <textarea
                    id="upcDescription"
                    name="upcDescription"
                    className={`${controlClass} ${styles.textarea}`}
                    rows={2}
                    maxLength={DESCRIPTION_MAX}
                    placeholder="Nombre comercial y presentación; por ejemplo, Leche Entera 1L"
                    value={values.upcDescription}
                    onChange={(e) => update("upcDescription", e.target.value)}
                    {...describedBy("upcDescription", errors.upcDescription, true)}
                  />
                </Field>
              </div>
            </fieldset>

            <fieldset className={styles.group}>
              <legend className={styles.groupTitle}>Clasificación</legend>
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
                        ? `Pertenece a ${values.categoryCode}`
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
            </fieldset>
          </div>

          <div className={styles.footer}>
            <LinkButton href={cancelHref} variant="secondary">
              Cancelar
            </LinkButton>
            <Button type="submit" variant="primary" loading={pending}>
              {!pending && <Icon name={isEdit ? "save" : "plus"} />}
              {pending ? "Guardando…" : isEdit ? "Guardar cambios" : "Crear producto"}
            </Button>
          </div>
        </section>

        <aside className={styles.side} aria-labelledby="audit-title">
          <h2 id="audit-title" className={styles.sideTitle}>
            <Icon name="clock" size={15} />
            Auditoría
            <span className={styles.sideHint}>Solo lectura</span>
          </h2>
          <dl className={styles.audit}>
            <div>
              <dt>Fecha de alta</dt>
              <dd>{isEdit ? formatDateTime(product.dateAdded) : <em>Se asignará al guardar</em>}</dd>
            </div>
            <div>
              <dt>Registrado por</dt>
              <dd>{isEdit ? product.addedBy : currentUsername}</dd>
            </div>
            <div>
              <dt>Última modificación</dt>
              <dd>{isEdit ? formatDateTime(product.updatedDate) : <em>Se asignará al guardar</em>}</dd>
            </div>
            <div>
              <dt>Modificado por</dt>
              <dd>
                {isEdit ? (
                  <>
                    {product.modifiedBy}
                    <span className={styles.auditNext}>Pasará a {currentUsername} al guardar</span>
                  </>
                ) : (
                  currentUsername
                )}
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </form>
  );
}
