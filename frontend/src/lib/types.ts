/** Tipos compartidos entre servidor y cliente (sin datos sensibles). */

export type UserRole = "admin" | "manager";

export interface CurrentUser {
  id: number;
  username: string;
  role: UserRole;
}

export interface Product {
  id: number;
  upcCode: string;
  /** true si el UPC proviene de notación científica y no es verificable. */
  upcPrecisionLoss: boolean;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
}

export interface Category {
  code: string;
  name: string | null;
}

export interface Subcategory {
  code: string;
  name: string | null;
  categoryCode: string;
}

export interface ProductInput {
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
}

export type ProductField = keyof ProductInput;
export type ProductFieldErrors = Partial<Record<ProductField, string>>;

export interface ProductFormState {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: ProductFieldErrors;
}

export interface LoginFormState {
  error?: string;
}

/* ---------- Importación CSV (contratos de /catalog-imports) ---------- */

export type ImportRowStatus = "IMPORTED" | "IMPORTED_WITH_WARNINGS" | "DUPLICATE" | "REJECTED";

export interface ImportIssue {
  code: string;
  severity: "info" | "warning" | "error";
  field?: string;
  message: string;
  originalValue?: string;
  normalizedValue?: string;
}

export interface ImportRowReport {
  lineNumber: number;
  sourceId: string | null;
  upcCode: string | null;
  description: string | null;
  status: ImportRowStatus;
  issues: ImportIssue[];
}

export interface ImportRowCounts {
  total: number;
  imported: number;
  importedWithWarnings: number;
  duplicates: number;
  rejected: number;
  precisionLoss: number;
}

export interface ImportCreated {
  categories: number;
  subcategories: number;
  products: number;
}

/** Previsualización: no modifica la base de datos. */
export interface CatalogImportPreview {
  sourceName: string;
  contentSha256: string;
  byteSize: number;
  existingBatchId: number | null;
  rows: ImportRowCounts;
  wouldCreate: ImportCreated;
  rowReports: ImportRowReport[];
}

/** Resultado definitivo de la importación confirmada. */
export interface CatalogImportResult {
  batchId: number;
  sourceName: string;
  contentSha256: string;
  alreadyImported: boolean;
  rows: ImportRowCounts;
  created: ImportCreated;
  catalogTotals: ImportCreated;
  rowReports: ImportRowReport[];
}

export type ImportActionResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string };
