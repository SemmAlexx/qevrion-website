# Build locally only. Public deployment requires separate authorization.
FROM node:24-alpine AS build
WORKDIR /app
ENV ASTRO_TELEMETRY_DISABLED=1
# A reviewed lockfile is a release prerequisite. Never silently resolve in Docker.
COPY package.json package-lock.json ./
RUN npm ci
COPY astro.config.mjs tsconfig.json ./
COPY src ./src
COPY public ./public
COPY scripts/bundle-report.mjs ./scripts/bundle-report.mjs
COPY scripts/build-headers.mjs ./scripts/build-headers.mjs
COPY scripts/validate-inventory.mjs ./scripts/validate-inventory.mjs
ARG SITE_URL
ARG PUBLIC_CONTACT_EMAIL
ENV SITE_URL=${SITE_URL} PUBLIC_CONTACT_EMAIL=${PUBLIC_CONTACT_EMAIL} QEVRION_PREVIEW_DRAFTS=false
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime
COPY deploy/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
COPY --from=build /app/dist/security-headers.conf /etc/nginx/security-headers.conf
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
ENTRYPOINT ["nginx", "-g", "daemon off;"]
