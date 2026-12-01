"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/server/api-client";
import { setSessionToken } from "@/lib/server/session";
import type { LoginFormState } from "@/lib/types";

/** Solo se permiten rutas internas como destino tras el login (evita open redirect). */
function safeRedirectTarget(value: FormDataEntryValue | null): string {
  const target = typeof value === "string" ? value : "";
  return target.startsWith("/") && !target.startsWith("//") && !target.includes("\\")
    ? target
    : "/products";
}

export async function loginAction(
  _previous: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!username || !password) return { error: "Ingrese su usuario y contraseña." };

  // La API aplica rate limiting por IP: se reenvía la IP del cliente para que el
  // límite no se comparta entre todos los usuarios del servidor de Next.js.
  const clientIp = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();

  let session: { accessToken: string; expiresIn: number };
  try {
    session = (
      await apiRequest<{ accessToken: string; expiresIn: number }>("/auth/login", {
        method: "POST",
        body: { username, password },
        forwardedFor: clientIp,
      })
    ).data;
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.status === 401) return { error: "Usuario o contraseña incorrectos." };
    if (error.status === 429)
      return { error: "Demasiados intentos de inicio de sesión. Espere un minuto e intente nuevamente." };
    if (error.status === 400) return { error: "Revise el usuario y la contraseña ingresados." };
    return { error: error.message };
  }

  await setSessionToken(session.accessToken, session.expiresIn);
  redirect(safeRedirectTarget(formData.get("next")));
}
