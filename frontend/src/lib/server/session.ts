import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "../session-cookie";
import { SESSION_COOKIE_SECURE } from "./config";

export async function getSessionToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

/**
 * Guarda el JWT en una cookie HttpOnly (inaccesible desde JavaScript), con
 * SameSite=Lax y la misma vigencia que el token. Solo en Server Actions.
 */
export async function setSessionToken(token: string, maxAgeSeconds: number): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: SESSION_COOKIE_SECURE,
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
