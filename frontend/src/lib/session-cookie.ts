/** Nombre de la cookie HttpOnly que guarda el JWT (compartido por proxy y servidor). */
export const SESSION_COOKIE = "upc_session";

/**
 * Lee la expiración (`exp`) del JWT sin verificar la firma. Solo se usa para
 * redirecciones optimistas en el proxy; la validación real la hace la API.
 */
export function readTokenExpiry(token: string): number | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(base64)) as { exp?: unknown };
    return typeof claims.exp === "number" ? claims.exp : null;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string, nowSeconds = Date.now() / 1000): boolean {
  const exp = readTokenExpiry(token);
  return exp === null || exp <= nowSeconds;
}
