# ---------- STAGE 1: build (frontend + server deps) ----------
FROM node:22.23.4-alpine AS builder

LABEL org.opencontainers.image.version="4.22.13"
LABEL org.opencontainers.image.title="OrbitPage"
LABEL org.opencontainers.image.description="Open-source, self-hosted link-in-bio and public page builder"
LABEL org.opencontainers.image.source="https://github.com/paoloronco/OrbitPage"
LABEL org.opencontainers.image.url="https://orbitpage.com/en-US/open-source"
LABEL org.opencontainers.image.documentation="https://github.com/paoloronco/OrbitPage/blob/main/docs/README.md"
LABEL org.opencontainers.image.licenses="MIT"

# Tool necessari per dipendenze native (es. sqlite3)
RUN apk add --no-cache python3 make g++

# --- Frontend (app directory) ---
WORKDIR /app/source
COPY app/package*.json ./
RUN npm ci
COPY app/ ./
ARG VITE_ENABLE_USERCENTRICS_PRIVACY_PAGE=true
ARG VITE_USERCENTRICS_PRIVACY_POLICY_ID=fd1ffcdf-b560-4ea0-ba72-da943d39d953
ARG VITE_USERCENTRICS_PRIVACY_POLICY_LANGUAGE=en
ARG VITE_DEFAULT_PRIVACY_POLICY_URL=/privacy
ENV VITE_ENABLE_USERCENTRICS_PRIVACY_PAGE=${VITE_ENABLE_USERCENTRICS_PRIVACY_PAGE}
ENV VITE_USERCENTRICS_PRIVACY_POLICY_ID=${VITE_USERCENTRICS_PRIVACY_POLICY_ID}
ENV VITE_USERCENTRICS_PRIVACY_POLICY_LANGUAGE=${VITE_USERCENTRICS_PRIVACY_POLICY_LANGUAGE}
ENV VITE_DEFAULT_PRIVACY_POLICY_URL=${VITE_DEFAULT_PRIVACY_POLICY_URL}
# Ensure clean build by removing any existing dist
RUN rm -rf dist
RUN npm run build

# --- Server (app/server directory) ---
WORKDIR /app/source/server
COPY app/server/package*.json ./
RUN npm ci --omit=dev --omit=optional
# Copy only production server source files (exclude test/debug scripts)
COPY app/server/server.js ./
COPY app/server/public-locale.js ./
COPY app/server/auth.js ./
COPY app/server/database.js ./
COPY app/server/schemas ./schemas
COPY app/server/services ./services
COPY app/server/routes ./routes

# ---------- STAGE 2: runtime ----------
FROM node:22.23.4-alpine

LABEL org.opencontainers.image.version="4.22.13"
LABEL org.opencontainers.image.title="OrbitPage"
LABEL org.opencontainers.image.description="Open-source, self-hosted link-in-bio and public page builder"
LABEL org.opencontainers.image.source="https://github.com/paoloronco/OrbitPage"
LABEL org.opencontainers.image.url="https://orbitpage.com/en-US/open-source"
LABEL org.opencontainers.image.documentation="https://github.com/paoloronco/OrbitPage/blob/main/docs/README.md"
LABEL org.opencontainers.image.licenses="MIT"

# SQLite serves the application. Python and the Docker CLI serve the isolated
# update-agent mode; the application container receives no Docker socket.
RUN apk add --no-cache sqlite python3 docker-cli

# npm is not needed at runtime; remove it to eliminate its bundled
# vulnerable packages (tar, minimatch, glob) from the final image
RUN npm uninstall -g npm

WORKDIR /app

# Copia build frontend (Vite -> dist) e server già pronto con node_modules
COPY --from=builder /app/source/dist /app/dist
COPY --from=builder /app/source/package-lock.json /app/package-lock.json
COPY --from=builder /app/source/server /app/server
COPY --from=builder /app/source/packages /app/packages

# entrypoint (quello che controlla OSS_JWT_SECRET)
COPY docker-entrypoint.sh /app/server/docker-entrypoint.sh
RUN chmod +x /app/server/docker-entrypoint.sh

# Bundle the host updater for existing installations and legacy updater migration.
COPY scripts/orbitpage-update.sh /app/orbitpage-update.sh
COPY scripts/orbitpage-update.py /app/orbitpage-update.py
RUN chmod +x /app/orbitpage-update.sh

ENV NODE_ENV=production

# Set default PORT environment variable
ENV PORT=8080
ENV HOST=0.0.0.0

# Identifies the registry namespace at runtime. The compatibility build overrides
# this value so the dashboard can show the Docker Hub migration notice.
ARG ORBITPAGE_DISTRIBUTION_IMAGE=docker.io/paoloronco/orbitpage
ENV ORBITPAGE_DISTRIBUTION_IMAGE=${ORBITPAGE_DISTRIBUTION_IMAGE}

# Persistent data directory — mount a volume here to survive container updates:
#   docker run -v /host/path/orbitpage-data:/app/data ...
ENV DATA_DIR=/app/data
RUN mkdir -p /app/data

# Porta/e usate dal tuo stack (lasciamo entrambe)
EXPOSE 8080 8443

WORKDIR /app/server
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "server.js"]
