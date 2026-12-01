import type { UserRole } from "./types";

const dateTimeFormatter = new Intl.DateTimeFormat("es", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

const dateFormatter = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeZone: "UTC" });

/** Las fechas del catálogo están en UTC; se muestran en UTC para evitar ambigüedad. */
export function formatDateTime(iso: string): string {
  return `${dateTimeFormatter.format(new Date(iso))} UTC`;
}

export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

/** Iniciales para el avatar a partir del usuario (p. ej. "jorge.gomez@x" → "JG", "admin@x" → "AD"). */
export function userInitials(username: string): string {
  const local = username.split("@")[0] ?? username;
  const parts = local.split(/[._\-\s]+/).filter(Boolean);
  const initials = parts.length >= 2 ? parts[0][0] + parts[1][0] : local.slice(0, 2);
  return initials.toUpperCase() || "?";
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrador",
  manager: "Consulta",
};
