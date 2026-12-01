"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { normalizeProductInput, UPC_PATTERN, validateProductInput } from "@/lib/product-validation";
import { ApiError } from "@/lib/server/api-client";
import {
  createProduct,
  deleteProduct,
  findProductByUpc,
  getSubcategories,
  updateProduct,
} from "@/lib/server/catalog";
import { isAdmin, requireUser } from "@/lib/server/dal";
import type { ProductField, ProductFormState, Subcategory } from "@/lib/types";

const FORBIDDEN_MESSAGE = "Su rol no permite realizar esta operación.";
const PRODUCT_FIELDS: ProductField[] = ["upcCode", "upcDescription", "categoryCode", "subCategoryCode"];

/**
 * Las Server Actions son endpoints públicos: cada una verifica la sesión y el
 * rol contra la API antes de actuar, aunque la interfaz ya oculte la acción.
 */
async function denyUnlessAdmin(): Promise<ProductFormState | null> {
  const user = await requireUser();
  return isAdmin(user) ? null : { status: "error", message: FORBIDDEN_MESSAGE };
}

/** Traduce errores de la API a mensajes de formulario; el resto se propaga. */
function toFormState(error: unknown): ProductFormState {
  if (!(error instanceof ApiError)) throw error;

  switch (error.status) {
    case 409:
      return {
        status: "error",
        message: "El código UPC ya está registrado en el catálogo.",
        fieldErrors: { upcCode: "Ya existe un producto con este código UPC." },
      };
    case 400: {
      const fieldErrors = Object.fromEntries(
        error.details
          .filter((d): d is { field: ProductField; message: string } =>
            PRODUCT_FIELDS.includes(d.field as ProductField),
          )
          .map((d) => [d.field, d.message]),
      );
      return { status: "error", message: error.message, fieldErrors };
    }
    case 403:
      return { status: "error", message: FORBIDDEN_MESSAGE };
    case 404:
      return { status: "error", message: "El producto ya no existe; puede haber sido eliminado." };
    default:
      return { status: "error", message: error.message };
  }
}

function readInput(formData: FormData) {
  const input = normalizeProductInput({
    upcCode: formData.get("upcCode"),
    upcDescription: formData.get("upcDescription"),
    categoryCode: formData.get("categoryCode"),
    subCategoryCode: formData.get("subCategoryCode"),
  });
  const fieldErrors = validateProductInput(input);
  return { input, fieldErrors, valid: Object.keys(fieldErrors).length === 0 };
}

export async function createProductAction(
  _previous: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const denied = await denyUnlessAdmin();
  if (denied) return denied;

  const { input, fieldErrors, valid } = readInput(formData);
  if (!valid) return { status: "error", message: "Revise los campos marcados.", fieldErrors };

  let id: number;
  try {
    id = (await createProduct(input)).id;
  } catch (error) {
    return toFormState(error);
  }

  revalidatePath("/products");
  redirect(`/products/${id}?notice=created`);
}

export async function updateProductAction(
  id: number,
  _previous: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const denied = await denyUnlessAdmin();
  if (denied) return denied;

  const { input, fieldErrors, valid } = readInput(formData);
  if (!valid) return { status: "error", message: "Revise los campos marcados.", fieldErrors };

  try {
    await updateProduct(id, input);
  } catch (error) {
    return toFormState(error);
  }

  revalidatePath("/products");
  redirect(`/products/${id}?notice=updated`);
}

export async function deleteProductAction(id: number): Promise<{ error: string }> {
  const denied = await denyUnlessAdmin();
  if (denied) return { error: denied.message ?? FORBIDDEN_MESSAGE };

  try {
    await deleteProduct(id);
  } catch (error) {
    return { error: toFormState(error).message ?? "No fue posible eliminar el producto." };
  }

  revalidatePath("/products");
  redirect("/products?notice=deleted");
}

/** SubCategorías de una Categoría para el selector dependiente. */
export async function getSubcategoriesAction(categoryCode: string): Promise<Subcategory[]> {
  await requireUser();
  if (!/^[A-Za-z0-9]{1,10}$/.test(categoryCode)) return [];
  try {
    return await getSubcategories(categoryCode);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return [];
    throw error;
  }
}

/** Verificación anticipada de UPC duplicado (la API sigue siendo la autoridad: 409). */
export async function checkUpcAction(
  upcCode: string,
  currentProductId?: number,
): Promise<{ taken: boolean; productId?: number }> {
  await requireUser();
  if (!UPC_PATTERN.test(upcCode)) return { taken: false };
  const existing = await findProductByUpc(upcCode);
  return existing && existing.id !== currentProductId
    ? { taken: true, productId: existing.id }
    : { taken: false };
}
