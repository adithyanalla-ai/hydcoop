#!/usr/bin/env bash
# Applies all migrations and fixtures to a throwaway local PostgreSQL cluster and runs concurrent sessions against it.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
DIR="$(mktemp -d)"; chmod 755 "$DIR"
run() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
[ "$(id -u)" = 0 ] && chown postgres "$DIR"
run "$BIN/initdb -D $DIR/data -U postgres >/dev/null"
run "$BIN/pg_ctl -D $DIR/data -o '-p 55433 -k $DIR -c listen_addresses=' -l $DIR/log start >/dev/null"
trap 'run "$BIN/pg_ctl -D $DIR/data stop >/dev/null"; rm -rf "$DIR"' EXIT
P="psql -h $DIR -p 55433 -U postgres -d postgres -v ON_ERROR_STOP=1 -q"
for f in "$ROOT"/supabase/tests/shim.sql "$ROOT"/supabase/migrations/*.sql "$ROOT"/supabase/seed/reference.sql "$ROOT"/supabase/tests/rls.sql; do $P < "$f" >/dev/null; done
python3 "$ROOT/scripts/concurrency.py" "$P"
