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

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrador",
  manager: "Consulta",
};
