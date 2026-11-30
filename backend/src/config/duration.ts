const UNIT_SECONDS = { s: 1, m: 60, h: 3600, d: 86400 } as const;

/** Convierte una duración validada (`<número><s|m|h|d>`, p. ej. `1h`) a segundos. */
export function durationToSeconds(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) throw new Error(`Duración inválida: ${value}`);
  return Number(match[1]) * UNIT_SECONDS[match[2] as keyof typeof UNIT_SECONDS];
}
