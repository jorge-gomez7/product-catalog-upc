/** Mensajes de confirmación tras operaciones (parámetro ?notice= en la URL). */
export const NOTICE_MESSAGES = {
  created: "Producto creado correctamente.",
  updated: "Cambios guardados correctamente.",
  deleted: "Producto eliminado del catálogo.",
} as const;

export type NoticeKind = keyof typeof NOTICE_MESSAGES;

export const isNoticeKind = (value: unknown): value is NoticeKind =>
  typeof value === "string" && Object.hasOwn(NOTICE_MESSAGES, value);
