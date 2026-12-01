import "server-only";
import { API_TIMEOUT_MS, API_URL } from "./config";

export interface ApiErrorDetail {
  field: string;
  message: string;
}

/** Error de la API con su código estable (p. ej. UPC_ALREADY_EXISTS). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: ApiErrorDetail[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  token?: string;
  body?: unknown;
  /** IP del cliente final, para que la API aplique límites por usuario y no por servidor. */
  forwardedFor?: string;
  /** Tiempo máximo de espera (p. ej. mayor para importaciones de archivos). */
  timeoutMs?: number;
}

export interface ApiResponse<T> {
  data: T;
  headers: Headers;
}

/**
 * Única puerta de salida hacia la API NestJS. Se ejecuta exclusivamente en el
 * servidor de Next.js: el navegador nunca recibe el JWT ni la URL de la API.
 */
export async function apiRequest<T>(
  path: string,
  { method = "GET", token, body, forwardedFor, timeoutMs = API_TIMEOUT_MS }: RequestOptions = {},
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = { Accept: "application/json" };
  // FormData (multipart) define su propio Content-Type con el boundary.
  const isMultipart = body instanceof FormData;
  if (body !== undefined && !isMultipart) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  if (forwardedFor) headers["X-Forwarded-For"] = forwardedFor;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isMultipart ? body : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new ApiError(
      503,
      "API_UNAVAILABLE",
      "No fue posible conectar con el servicio del catálogo. Intente nuevamente.",
    );
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as {
      code?: string;
      message?: string;
      details?: ApiErrorDetail[];
    };
    throw new ApiError(
      response.status,
      payload.code ?? "ERROR",
      payload.message ?? "La operación no pudo completarse.",
      Array.isArray(payload.details) ? payload.details : [],
    );
  }

  const data = response.status === 204 ? undefined : await response.json();
  return { data: data as T, headers: response.headers };
}
