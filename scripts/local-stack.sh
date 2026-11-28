#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node scripts/local-environment.mjs
dc=(docker compose --project-name takaflow-local --env-file .env.local-runtime -f compose.local.yaml)
"${dc[@]}" up -d --wait db mail
"${dc[@]}" exec -T db psql -U postgres -v ON_ERROR_STOP=1 -c 'create schema if not exists auth' >/dev/null
"${dc[@]}" up -d auth
ready=false
for ((i=0;i<60;i++)); do
 if curl -fsS http://127.0.0.1:55421/health >/dev/null 2>&1; then ready=true;break;fi
 sleep 1
done
if [[ "$ready" != true ]]; then "${dc[@]}" logs --tail 20 auth >&2;exit 1;fi
"${dc[@]}" exec -T db psql -U postgres -v ON_ERROR_STOP=1 >/dev/null <<'SQL'
do $$ begin
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
end $$;
create or replace function auth.uid() returns uuid language sql stable
set search_path='' as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
grant usage on schema auth to authenticated,anon;
create table if not exists public.takaflow_local_migrations(name text primary key);
SQL
for migration in supabase/migrations/*.sql; do
 name="$(basename "$migration")"
 applied="$("${dc[@]}" exec -T db psql -U postgres -Atc "select 1 from public.takaflow_local_migrations where name='$name'")"
 if [[ "$applied" != 1 ]]; then
  "${dc[@]}" exec -T db psql -U postgres -v ON_ERROR_STOP=1 < "$migration" >/dev/null
  "${dc[@]}" exec -T db psql -U postgres -v ON_ERROR_STOP=1 -c "insert into public.takaflow_local_migrations values('$name')" >/dev/null
 fi
done
runtime_password="$(node --env-file=.env.local-runtime -p 'process.env.LOCAL_RUNTIME_PASSWORD')"
"${dc[@]}" exec -T db psql -U postgres -v ON_ERROR_STOP=1 -v password="$runtime_password" >/dev/null <<'SQL'
select format('create role takaflow_runtime login noinherit password %L', :'password')
where not exists(select 1 from pg_roles where rolname='takaflow_runtime') \gexec
grant takaflow_customer,takaflow_operator,takaflow_billing to takaflow_runtime;
SQL
printf '%s\n' 'TakaFlow local Auth, PostgreSQL and Mailpit are running.'
