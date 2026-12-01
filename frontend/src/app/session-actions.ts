"use server";

import { redirect } from "next/navigation";
import { clearSession } from "@/lib/server/session";

/** Cierra la sesión descartando la cookie con el token. */
export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect("/login?reason=logout");
}
