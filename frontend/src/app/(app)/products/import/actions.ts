"use server";

import { revalidatePath } from "next/cache";
import { CSV_MAX_BYTES } from "@/lib/csv-import";
import { ApiError } from "@/lib/server/api-client";
import { confirmCatalogImport, previewCatalogImport } from "@/lib/server/catalog";
import { isAdmin, requireUser } from "@/lib/server/dal";
import type {
  CatalogImportPreview,
  CatalogImportResult,
  ImportActionResult,
} from "@/lib/types";

const fail = (code: string, message: string) => ({ ok: false as const, code, message });

/**
 * Las Server Actions son endpoints públicos: se verifica la sesión y el rol con
 * la API antes de reenviar el archivo (la API vuelve a exigir el rol admin).
 */
async function readUpload(formData: FormData): Promise<
  { ok: true; file: File } | { ok: false; code: string; message: string }
> {
  const user = await requireUser();
  if (!isAdmin(user)) return fail("FORBIDDEN", "Su rol no permite importar productos.");

  const file = formData.get("file");
  if (!(file instanceof File)) return fail("FILE_REQUIRED", "Seleccione un archivo CSV.");
  if (file.size === 0) return fail("EMPTY_FILE", "El archivo está vacío.");
  if (file.size > CSV_MAX_BYTES)
    return fail("PAYLOAD_TOO_LARGE", "El archivo supera el tamaño máximo permitido (2 MB).");
  return { ok: true, file };
}

function toFailure(error: unknown) {
  if (!(error instanceof ApiError)) throw error;
  if (error.status === 403) return fail("FORBIDDEN", "Su rol no permite importar productos.");
  return fail(error.code, error.message);
}

/** Paso 2: análisis del archivo en la API, sin modificar la base de datos. */
export async function previewImportAction(
  formData: FormData,
): Promise<ImportActionResult<CatalogImportPreview>> {
  const upload = await readUpload(formData);
  if (!upload.ok) return upload;

  try {
    return { ok: true, data: await previewCatalogImport(upload.file, upload.file.name) };
  } catch (error) {
    return toFailure(error);
  }
}

/**
 * Paso 3: confirmación. Se reenvía el mismo archivo con el SHA-256 de la
 * previsualización; la API rechaza un contenido distinto y revalida todo.
 */
export async function confirmImportAction(
  formData: FormData,
): Promise<ImportActionResult<CatalogImportResult>> {
  const upload = await readUpload(formData);
  if (!upload.ok) return upload;

  const expectedSha256 = formData.get("expectedSha256");
  if (typeof expectedSha256 !== "string" || !/^[0-9a-f]{64}$/.test(expectedSha256))
    return fail("PREVIEW_REQUIRED", "Analice el archivo antes de confirmar la importación.");

  try {
    const result = await confirmCatalogImport(upload.file, upload.file.name, expectedSha256);
    revalidatePath("/products");
    return { ok: true, data: result };
  } catch (error) {
    return toFailure(error);
  }
}
