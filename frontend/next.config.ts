import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // Todas las rutas dependen de la sesión del usuario: no hay contenido
  // compartible entre usuarios que justifique Cache Components. Se desactiva
  // para evitar cualquier riesgo de cachear datos de un usuario para otro.
  cacheComponents: false,
  partialPrefetching: false,
  reactCompiler: true,
  poweredByHeader: false,
  // Solo en la imagen Docker (NEXT_OUTPUT=standalone): servidor mínimo autocontenido.
  // En desarrollo local se mantiene la salida estándar para `next start`.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  experimental: {
    // Importación CSV: archivo de hasta 2 MB (validado en la Server Action y en la
    // API) más el overhead de multipart. El valor por defecto de Next.js es 1 MB.
    serverActions: { bodySizeLimit: "3mb" },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
