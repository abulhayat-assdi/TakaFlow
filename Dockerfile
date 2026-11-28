FROM node:24.19.0-bookworm-slim AS dependencies
WORKDIR /app
COPY package*.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/mobile/package.json ./apps/mobile/
COPY apps/web/package.json ./apps/web/
COPY packages/schemas/package.json ./packages/schemas/
COPY packages/shared/package.json ./packages/shared/
COPY packages/ui/package.json ./packages/ui/
RUN npm ci --no-audit --no-fund
COPY apps ./apps
COPY packages ./packages

FROM dependencies AS web-build
COPY vite.config.ts tsconfig.json ./
COPY scripts/offline-shell.mjs scripts/check-public-auth.mjs ./scripts/
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ARG VITE_SUPPORT_EMAIL
ARG VITE_GOOGLE_SIGN_IN_ENABLED
RUN node scripts/check-public-auth.mjs && npm run build:live

FROM dependencies AS api
USER node
ENV NODE_ENV=production PORT=3001
EXPOSE 3001
CMD ["npm", "run", "api"]

FROM caddy:2.11.7-alpine AS web
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=web-build /app/apps/web/dist /srv
