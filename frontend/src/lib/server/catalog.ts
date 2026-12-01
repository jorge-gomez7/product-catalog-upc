import "server-only";
import type {
  CatalogImportPreview,
  CatalogImportResult,
  Category,
  Product,
  ProductInput,
  Subcategory,
} from "../types";
import { ApiError } from "./api-client";
import { authedRequest } from "./dal";

export const PAGE_SIZE = 20;

export interface ProductPage {
  items: Product[];
  total: number;
  page: number;
  pageCount: number;
}

export async function listProducts({ page, upc }: { page: number; upc?: string }): Promise<ProductPage> {
  const params = new URLSearchParams({
    limit: String(PAGE_SIZE),
    offset: String((page - 1) * PAGE_SIZE),
  });
  if (upc) params.set("upcCode", upc);

  const { data, headers } = await authedRequest<Product[]>(`/products?${params.toString()}`);
  const total = Number(headers.get("X-Total-Count") ?? data.length);
  return { items: data, total, page, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/** Detalle de un producto; null si no existe. */
export async function getProduct(id: number): Promise<Product | null> {
  try {
    return (await authedRequest<Product>(`/products/${id}`)).data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function findProductByUpc(upcCode: string): Promise<Product | null> {
  const { data } = await authedRequest<Product[]>(`/products?upcCode=${encodeURIComponent(upcCode)}`);
  return data[0] ?? null;
}

export async function getCategories(): Promise<Category[]> {
  return (await authedRequest<Category[]>("/categories")).data;
}

export async function getSubcategories(categoryCode: string): Promise<Subcategory[]> {
  return (
    await authedRequest<Subcategory[]>(`/categories/${encodeURIComponent(categoryCode)}/subcategories`)
  ).data;
}

export interface CatalogStats {
  products: number;
  categories: number;
  subcategories: number;
  unverifiable: number;
}

/**
 * Indicadores del catálogo a partir de los endpoints existentes (sin cambios en
 * la API): el listado completo aporta el total y los UPC no verificables, y la
 * clasificación se cuenta consultando las subcategorías de cada categoría.
 * Limitación: recorre el catálogo completo; para volúmenes grandes convendría
 * un endpoint de agregados en la API.
 */
export async function getCatalogStats(): Promise<CatalogStats> {
  const [{ data: products, headers }, categories] = await Promise.all([
    authedRequest<Product[]>("/products"),
    getCategories(),
  ]);
  const subcategoryLists = await Promise.all(categories.map((c) => getSubcategories(c.code)));
  return {
    products: Number(headers.get("X-Total-Count") ?? products.length),
    categories: categories.length,
    subcategories: subcategoryLists.reduce((sum, list) => sum + list.length, 0),
    unverifiable: products.filter((p) => p.upcPrecisionLoss).length,
  };
}

const toPayload =(input: ProductInput) => ({
  upcCode: input.upcCode,
  upcDescription: input.upcDescription || null,
  categoryCode: input.categoryCode,
  subCategoryCode: input.subCategoryCode,
});

export async function createProduct(input: ProductInput): Promise<Product> {
  return (await authedRequest<Product>("/products", { method: "POST", body: toPayload(input) })).data;
}

export async function updateProduct(id: number, input: ProductInput): Promise<Product> {
  return (await authedRequest<Product>(`/products/${id}`, { method: "PUT", body: toPayload(input) }))
    .data;
}

export async function deleteProduct(id: number): Promise<void> {
  await authedRequest<void>(`/products/${id}`, { method: "DELETE" });
}

/* ---------- Importación CSV (solo administradores; la API valida el rol) ---------- */

const IMPORT_TIMEOUT_MS = 60_000;

function csvFormData(file: Blob, fileName: string, expectedSha256?: string): FormData {
  const form = new FormData();
  if (expectedSha256) form.set("expectedSha256", expectedSha256);
  form.set("file", file, fileName);
  return form;
}

/** Analiza el archivo en la API sin modificar la base de datos. */
export async function previewCatalogImport(file: Blob, fileName: string): Promise<CatalogImportPreview> {
  return (
    await authedRequest<CatalogImportPreview>("/catalog-imports/preview", {
      method: "POST",
      body: csvFormData(file, fileName),
      timeoutMs: IMPORT_TIMEOUT_MS,
    })
  ).data;
}

/** Confirma la importación; la API exige que el contenido coincida con el previsualizado. */
export async function confirmCatalogImport(
  file: Blob,
  fileName: string,
  expectedSha256: string,
): Promise<CatalogImportResult> {
  return (
    await authedRequest<CatalogImportResult>("/catalog-imports", {
      method: "POST",
      body: csvFormData(file, fileName, expectedSha256),
      timeoutMs: IMPORT_TIMEOUT_MS,
    })
  ).data;
}
