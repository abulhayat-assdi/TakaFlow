#!/usr/bin/env bash
set -euo pipefail
if [[ $# != 1 ]]; then printf '%s\n' 'Usage: npm run local:owner -- <verified-email>' >&2; exit 1; fi
cd "$(dirname "$0")/.."
docker compose --project-name takaflow-local --env-file .env.local-runtime -f compose.local.yaml  exec -T db psql -U postgres -v ON_ERROR_STOP=1 -v email="$1" <<'SQL'
select 1 / (count(*) = 1)::int from auth.users where lower(email)=lower(:'email') and email_confirmed_at is not null;
insert into control.operator_memberships(user_id,role)
 select id,'owner' from auth.users where lower(email)=lower(:'email') and email_confirmed_at is not null
on conflict(user_id) do update set role='owner',active=true;
SQL
