import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { CurrentUser } from "../types";
import { ApiError, apiRequest, type ApiResponse } from "./api-client";
import { getSessionToken } from "./session";

const LOGIN_EXPIRED = "/login?reason=expired";

/**
 * Usuario autenticado según la API (GET /auth/me). La API es la autoridad:
 * el rol nunca se deduce del contenido del token en el Front.
 * Memorizado por petición con `cache` de React.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = await getSessionToken();
  if (!token) return null;
  try {
    return (await apiRequest<CurrentUser>("/auth/me", { token })).data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
});

/** Exige sesión válida; redirige al login si no existe o expiró. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect((await getSessionToken()) ? LOGIN_EXPIRED : "/login");
  return user;
}

export const isAdmin = (user: CurrentUser): boolean => user.role === "admin";

/**
 * Llamada autenticada a la API. Una sesión rechazada (401) redirige al login
 * indicando que expiró; el resto de errores se propaga como ApiError.
 */
export async function authedRequest<T>(
  path: string,
  options: Omit<Parameters<typeof apiRequest>[1], "token"> = {},
): Promise<ApiResponse<T>> {
  const token = await getSessionToken();
  if (!token) redirect("/login");
  try {
    return await apiRequest<T>(path, { ...options, token });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect(LOGIN_EXPIRED);
    throw error;
  }
}
