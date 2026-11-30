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
