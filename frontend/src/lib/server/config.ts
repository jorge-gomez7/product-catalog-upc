import "server-only";

function parseApiUrl(value: string): string {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
    return url.toString().replace(/\/$/, "");
  } catch {
    throw new Error(`API_URL inválida: "${value}". Debe ser una URL http(s).`);
  }
}

/** URL de la API NestJS. Solo existe en el servidor de Next.js. */
export const API_URL = parseApiUrl(process.env.API_URL ?? "http://localhost:3000");

export const SESSION_COOKIE_SECURE =
  process.env.SESSION_COOKIE_SECURE !== undefined
    ? process.env.SESSION_COOKIE_SECURE === "true"
    : process.env.NODE_ENV === "production";

/** Tiempo máximo de espera de cada llamada a la API. */
export const API_TIMEOUT_MS = 10_000;
