#!/usr/bin/env bash
# Starts a throwaway PostgreSQL 16 cluster for local tests (used when Docker is not available).
set -euo pipefail
PGBIN="${PGBIN:-/usr/lib/postgresql/16/bin}"
DATA="${PGDATA_DIR:-/tmp/oluso-pg}"
PORT="${PGPORT:-5433}"
RUN_AS="${PG_RUN_AS:-postgres}"
if [ ! -d "$DATA" ]; then
  mkdir -p "$DATA" && chown "$RUN_AS" "$DATA"
  su "$RUN_AS" -s /bin/bash -c "$PGBIN/initdb -D $DATA -U postgres --auth=trust >/dev/null"
fi
su "$RUN_AS" -s /bin/bash -c "$PGBIN/pg_ctl -D $DATA -o '-p $PORT -k /tmp -c max_connections=400' -l $DATA/log.txt start >/dev/null" || true
for i in $(seq 1 30); do "$PGBIN/pg_isready" -h 127.0.0.1 -p "$PORT" >/dev/null 2>&1 && break; sleep 0.5; done
echo "postgres://postgres@127.0.0.1:$PORT/postgres"
