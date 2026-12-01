# Imagen del Front Next.js (multi-stage, salida standalone). No contiene secretos:
# API_URL y la configuración de la cookie se inyectan en tiempo de ejecución.

FROM node:22-alpine AS base
WORKDIR /app
# Reintentos ante fallos transitorios de red al descargar dependencias.
ENV NEXT_TELEMETRY_DISABLED=1 \
    npm_config_fetch_retries=5 \
    npm_config_fetch_retry_maxtimeout=120000

# ---------- Dependencias ----------
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# ---------- Compilación ----------
FROM deps AS build
COPY . .
ENV NEXT_OUTPUT=standalone
RUN npm run build

# ---------- Ejecución ----------
FROM base AS runtime
ENV NODE_ENV=production \
    PORT=3001 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static

# Sin privilegios de root en tiempo de ejecución.
USER node
EXPOSE 3001

HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3001) + '/login').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

CMD ["node", "server.js"]
