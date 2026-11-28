#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/local-stack.sh
local_admin_password_only="${TAKAFLOW_LOCAL_ADMIN_PASSWORD_ONLY:-1}"
HOST=127.0.0.1 TAKAFLOW_LOCAL_ADMIN_PASSWORD_ONLY="$local_admin_password_only" node --env-file=.env.local-runtime --import tsx apps/api/src/server.ts &
service=$!
trap 'kill "$service" 2>/dev/null || true' EXIT
VITE_LOCAL_RUNTIME_PROXY=1 VITE_LOCAL_ADMIN_PASSWORD_ONLY="$local_admin_password_only" ./node_modules/.bin/vite apps/web --mode local-runtime --host 127.0.0.1 --port 5174 --strictPort
