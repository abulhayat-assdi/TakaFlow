#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
container="takaflow-runtime-test-$$"
trap 'docker rm -f "$container" >/dev/null 2>&1 || true' EXIT
password="$(python3 -c 'import secrets; print(secrets.token_hex(24))')"
docker run -d --name "$container" -p 127.0.0.1::5432 -e POSTGRES_PASSWORD="$password" postgres:16.15-alpine >/dev/null
for ((i=0;i<40;i++)); do
 if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then break; fi
 sleep 1
done
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/bootstrap.sql >/dev/null
for migration in supabase/migrations/*.sql; do
 docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < "$migration" >/dev/null
done
endpoint="$(docker port "$container" 5432/tcp)"
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 -v password="$password" >/dev/null <<'SQL'
create role runtime_fixture login password :'password' nosuperuser nobypassrls noinherit;
grant takaflow_customer,takaflow_operator,takaflow_billing to runtime_fixture;
SQL
TEST_ADMIN_DATABASE_URL="postgresql://postgres:$password@$endpoint/postgres" DATABASE_URL="postgresql://runtime_fixture:$password@$endpoint/postgres" PROMO_SECRET="$password" ./node_modules/.bin/tsx scripts/test-runtime.ts
