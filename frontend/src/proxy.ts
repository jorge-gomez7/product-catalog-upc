import { NextResponse, type NextRequest } from "next/server";
import { isTokenExpired, SESSION_COOKIE } from "@/lib/session-cookie";

/**
 * Redirección optimista: evita renderizar rutas protegidas sin sesión o con
 * una sesión ya expirada. No es el control de seguridad: cada página y Server
 * Action valida la sesión contra la API (GET /auth/me), que es la autoridad.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const expired = token !== undefined && isTokenExpired(token);

  if (pathname === "/login") {
    const response = NextResponse.next();
    if (expired) response.cookies.delete(SESSION_COOKIE);
    return response;
  }

  if (!token || expired) {
    const loginUrl = new URL("/login", request.url);
    if (expired) loginUrl.searchParams.set("reason", "expired");
    if (pathname !== "/") loginUrl.searchParams.set("next", `${pathname}${search}`);

    const response = NextResponse.redirect(loginUrl);
    if (expired) response.cookies.delete(SESSION_COOKIE);
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|ico)$).*)"],
};
