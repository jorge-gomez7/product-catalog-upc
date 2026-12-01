# Imagen de la API NestJS (multi-stage). La misma imagen ejecuta la API y el paso de
# inicialización (migraciones + carga del CSV), según el comando del contenedor.

# Alpine incluye libssl3/libcrypto3 (requeridas por el motor de migraciones de Prisma)
# sin instalar paquetes del sistema; Prisma, argon2 y Next.js publican binarios musl.
FROM node:22-alpine AS base
WORKDIR /app
# Reintentos ante fallos transitorios de red al descargar dependencias.
ENV npm_config_fetch_retries=5 \
    npm_config_fetch_retry_maxtimeout=120000

# ---------- Compilación ----------
FROM base AS build
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
# Instalación reproducible desde el lockfile. El postinstall genera el cliente Prisma
# a partir del esquema copiado y descarga el motor de migraciones.
RUN npm ci
COPY . .
# Se regenera el cliente ya con tsconfig.json presente: sin él, Prisma genera imports
# con extensión .ts que no resuelven tras compilar.
RUN npx prisma generate \
  && npm run build \
  # Conserva solo las dependencias de producción (incluido el CLI de Prisma para
  # `migrate deploy`) sin volver a descargarlas.
  && npm prune --omit=dev \
  && npm cache clean --force

# ---------- Ejecución ----------
FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/prisma.config.ts ./prisma.config.ts
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

# Sin privilegios de root en tiempo de ejecución.
USER node
EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

CMD ["node", "dist/main.js"]
