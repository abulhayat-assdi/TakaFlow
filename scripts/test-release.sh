#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

project="takaflow-release-$$"
database="${project}-db"
scratch="$(mktemp -d)"
compose=(docker compose --env-file /dev/null -p "$project" -f compose.yaml -f "$scratch/compose.test.yaml")
export DATABASE_URL="postgresql://takaflow_runtime:$(openssl rand -hex 24)@release-db:5432/postgres"
export SUPABASE_URL=https://auth.example.test
export SUPABASE_PUBLISHABLE_KEY=sb_publishable_release_smoke
export PUBLIC_APP_URL=https://app.example.test
export PUBLIC_SUPPORT_EMAIL=support@example.test
export GOOGLE_SIGN_IN_ENABLED=false
export PROMO_SECRET="$(openssl rand -hex 32)"
export AI_COMPLETIONS_URL='' AI_MODEL='' AI_PROVIDER_API_KEY=''
export SSLCOMMERZ_MODE='' SSLCOMMERZ_STORE_ID='' SSLCOMMERZ_STORE_PASSWORD=''
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=release-db \
  -addext subjectAltName=DNS:release-db -keyout "$scratch/server.key" \
  -out "$scratch/server.crt" >/dev/null 2>&1
export DATABASE_CA_PEM="$(cat "$scratch/server.crt")"
cat > "$scratch/compose.test.yaml" <<YAML
services:
  api:
    healthcheck:
      interval: 2s
  web:
    ports: ['127.0.0.1::8080']
    healthcheck:
      interval: 2s
networks:
  default:
    external: true
    name: $project
YAML

cleanup() {
  status=$?
  if [[ "$status" != 0 ]]; then
    "${compose[@]}" logs --no-color --tail 25 api web >&2 || true
  fi
  "${compose[@]}" down --remove-orphans --rmi local >/dev/null 2>&1 || true
  docker rm -f "$database" >/dev/null 2>&1 || true
  docker network rm "$project" >/dev/null 2>&1 || true
  rm -rf "$scratch"
}
trap cleanup EXIT
wait_db() {
  for ((attempt=0; attempt<40; attempt++)); do
    if docker exec "$database" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  docker logs --tail 20 "$database" >&2
  return 1
}

export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
docker network create --subnet "${TAKAFLOW_RELEASE_SUBNET:-10.236.102.0/24}" "$project" >/dev/null
docker run -d --name "$database" --network "$project" --network-alias release-db \
  -e POSTGRES_PASSWORD postgres:16.15-alpine >/dev/null
unset POSTGRES_PASSWORD
wait_db
docker cp "$scratch/server.crt" "$database:/var/lib/postgresql/data/server.crt"
docker cp "$scratch/server.key" "$database:/var/lib/postgresql/data/server.key"
docker exec -u root "$database" sh -ec 'chown postgres:postgres /var/lib/postgresql/data/server.*; chmod 600 /var/lib/postgresql/data/server.key'
sql=(docker exec -i "$database" psql -X -U postgres -v ON_ERROR_STOP=1)
"${sql[@]}" -c "alter system set ssl='on'" >/dev/null
docker restart "$database" >/dev/null
wait_db
"${sql[@]}" < supabase/tests/bootstrap.sql >/dev/null
for migration in supabase/migrations/*.sql; do
  "${sql[@]}" < "$migration" >/dev/null
done
"${sql[@]}" < supabase/ops/runtime-role.sql >/dev/null
runtime_password="${DATABASE_URL#*takaflow_runtime:}"
"${sql[@]}" -v fixture_password="${runtime_password%@*}" >/dev/null <<'SQL'
alter role takaflow_runtime password :'fixture_password';
SQL

"${compose[@]}" config --quiet
"${compose[@]}" up -d --build --wait --wait-timeout 120
origin="http://$("${compose[@]}" port web 8080)"
curl -fsS "$origin/health/live" | grep -q '"status":"ok"'
curl -fsS "$origin/health/ready" | grep -q '"status":"ok"'
curl -fsS "$origin/privacy" | grep -q 'id="root"'
curl -fsS -D "$scratch/headers" "$origin/admin" -o "$scratch/index"
grep -qi '^content-security-policy:' "$scratch/headers"
grep -qi '^cache-control: no-cache' "$scratch/headers"
grep -q 'id="root"' "$scratch/index"
asset="$(grep -oE '/assets/[^"]+\.js' "$scratch/index" | head -1)"
curl -fsS -D "$scratch/headers" "$origin$asset" -o /dev/null
grep -qi '^cache-control:.*immutable' "$scratch/headers"
curl -fsS "$origin/offline-sw.js" | grep -q 'takaflow-shell-'
[[ "$(curl -sS -o /dev/null -w '%{http_code}' "$origin/assets/missing.js")" == 404 ]]
[[ "$(curl -sS -o /dev/null -w '%{http_code}' "$origin/api/admin/v1/workspace")" == 401 ]]
[[ -z "$("${compose[@]}" ps -q api | xargs docker port)" ]]
"${sql[@]}" -c 'revoke takaflow_billing from takaflow_runtime' >/dev/null
[[ "$(curl -sS -o /dev/null -w '%{http_code}' "$origin/health/ready")" == 503 ]]
printf '%s\n' 'PASS: production Compose, verified PostgreSQL TLS, readiness, SPA routing, headers, cache rules and private API.'
