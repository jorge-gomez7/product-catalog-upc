/**
 * Marca de Catálogo UPC: marco de escaneo con barras de código. Las barras
 * alternan grosores como un código real; la última lleva el acento celeste.
 */
export function BrandMark({ size = 24, accent = "var(--sky-400)" }: { size?: number; accent?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M4 10V7a3 3 0 0 1 3-3h3M22 4h3a3 3 0 0 1 3 3v3M28 22v3a3 3 0 0 1-3 3h-3M10 28H7a3 3 0 0 1-3-3v-3"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
      <rect x="9" y="10" width="2" height="12" rx="0.6" fill="currentColor" />
      <rect x="12.5" y="10" width="1.2" height="12" rx="0.5" fill="currentColor" />
      <rect x="15" y="10" width="2.6" height="12" rx="0.6" fill="currentColor" />
      <rect x="19" y="10" width="1.2" height="12" rx="0.5" fill="currentColor" />
      <rect x="21.5" y="10" width="1.6" height="12" rx="0.6" fill={accent} />
    </svg>
  );
}
