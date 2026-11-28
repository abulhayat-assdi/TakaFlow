FROM node:24.19.0-bookworm-slim AS dependencies
WORKDIR /app
COPY package*.json ./
COPY apps ./apps
COPY packages ./packages
RUN npm ci --no-audit --no-fund

FROM dependencies AS web-build
COPY vite.config.ts tsconfig.json ./
COPY scripts/offline-shell.mjs ./scripts/offline-shell.mjs
ARG VITE_SUPABASE_URL
ARG PUBLIC_SUPABASE_ANON
ARG VITE_API_BASE_URL
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN VITE_SUPABASE_PUBLISHABLE_KEY="$PUBLIC_SUPABASE_ANON" npm run build:live

FROM dependencies AS api
USER node
ENV NODE_ENV=production PORT=3001
EXPOSE 3001
CMD ["npm", "run", "api"]

FROM caddy:2.11.7-alpine AS web
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=web-build /app/apps/web/dist /srv
