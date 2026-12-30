#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
container="takaflow-db-test-$$"
trap 'docker rm -f "$container" >/dev/null 2>&1 || true' EXIT
# Random ephemeral credential; no exposed host port and no persistent volume.
password="$(python3 -c 'import secrets; print(secrets.token_hex(24))')"
docker run -d --name "$container" -e POSTGRES_PASSWORD="$password" postgres:16.15-alpine >/dev/null
ready=false
for attempt in {1..60}; do
 # The image first runs a short-lived setup server on the socket only, then restarts.
 # Waiting for TCP means the real server is up, so the scripts below are not cut off.
 if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then ready=true; break; fi
 sleep 1
done
if [[ "$ready" != true ]]; then echo 'Database did not start' >&2; exit 1; fi
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/bootstrap.sql
for migration in supabase/migrations/*.sql; do
 docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < "$migration"
done
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/core.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/saas.sql
