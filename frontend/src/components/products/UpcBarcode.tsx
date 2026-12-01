import { upcCheckDigit } from "@/lib/upc";

/**
 * Representación UPC-A (95 módulos) del código almacenado, generada a partir de
 * sus dígitos: guardas 101 / 01010 / 101, codificación L a la izquierda y R a
 * la derecha. Es decorativa; el código legible se muestra aparte.
 */
const L_CODES = [
  "0001101", "0011001", "0010011", "0111101", "0100011",
  "0110001", "0101111", "0111011", "0110111", "0001011",
];

const invert = (bits: string) => [...bits].map((b) => (b === "1" ? "0" : "1")).join("");

/** Módulos UPC-A; null si el código no tiene 12 dígitos o su dígito verificador no coincide. */
export function upcModules(upc: string): string | null {
  if (!/^\d{12}$/.test(upc) || upcCheckDigit(upc) !== Number(upc[11])) return null;
  const digits = [...upc].map(Number);
  const left = digits.slice(0, 6).map((d) => L_CODES[d]).join("");
  const right = digits.slice(6).map((d) => invert(L_CODES[d])).join("");
  return `101${left}01010${right}101`;
}

export function UpcBarcode({ upc, className }: { upc: string; className?: string }) {
  const modules = upcModules(upc);
  if (!modules) return null;
  const guard = new Set([0, 1, 2, 45, 46, 47, 48, 49, 92, 93, 94]);

  return (
    <svg
      viewBox="0 0 95 60"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      {[...modules].map((bit, i) =>
        bit === "1" ? (
          <rect key={i} x={i} y={0} width={1} height={guard.has(i) ? 60 : 54} fill="currentColor" />
        ) : null,
      )}
    </svg>
  );
}
