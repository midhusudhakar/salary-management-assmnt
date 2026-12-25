#!/usr/bin/env bash
# Starts everything in the container and watches it. If one process stops, the container stops too,
# so that Docker or Kubernetes notices and starts it again.
#
# APP_ROLE chooses what runs:
#   all (default)       everything
#   web, api, worker    only that part, so that each can have its own number of copies
#   setup               the migrations and the seed, and then it stops
set -Eeuo pipefail

# The mode: production runs the compiled code, development runs the source code and reloads it.
MODE="${APP_ENV:-production}"
case "$MODE" in
  development | production) echo "Mode: $MODE" ;;
  *) echo "APP_ENV must be development or production, not '$MODE'" >&2; exit 1 ;;
esac
export NODE_ENV="$MODE"

ROLE="${APP_ROLE:-all}"
case "$ROLE" in
  all | web | api | worker | setup) echo "Role: $ROLE" ;;
  *) echo "APP_ROLE must be all, web, api, worker or setup, not '$ROLE'" >&2; exit 1 ;;
esac

apps=()
stores=()

# On shutdown, stop the apps first, so they can finish their work while the database is still there.
stop() {
  trap '' TERM INT
  for pid in "${apps[@]}"; do kill -TERM "$pid" 2>/dev/null || true; done
  for pid in "${apps[@]}"; do wait "$pid" 2>/dev/null || true; done
  for pid in "${stores[@]}"; do kill -INT "$pid" 2>/dev/null || true; done
  for pid in "${stores[@]}"; do wait "$pid" 2>/dev/null || true; done
}
trap 'stop; exit 0' TERM INT
trap 'stop; exit 1' ERR

# The switch: start our own PostgreSQL only when no external one is given.
if [[ "$ROLE" == web ]]; then
  echo 'The website needs no database, only the API'
elif [[ -z "${DATABASE_URL:-}" ]]; then
  echo 'Database: built-in PostgreSQL'
  export DATABASE_URL=postgres://salary@127.0.0.1:5432/postgres
  if [[ ! -s "$PGDATA/PG_VERSION" ]]; then
    # No password needed: this database only listens inside the container.
    initdb --username=salary --auth=trust --encoding=UTF8 >/dev/null
  fi
  postgres -c listen_addresses=127.0.0.1 -c unix_socket_directories=/tmp &
  stores+=($!)
else
  echo 'Database: external PostgreSQL'
fi

# The same switch for Redis.
if [[ "$ROLE" == web ]]; then
  :
elif [[ -z "${REDIS_URL:-}" ]]; then
  echo 'Redis: built-in'
  mkdir -p /data/redis
  redis-server --bind 127.0.0.1 --dir /data/redis --appendonly yes --loglevel warning &
  stores+=($!)
else
  echo 'Redis: external'
fi

# Wait up to 60 seconds for the database, wherever it runs.
if [[ "$ROLE" != web ]]; then
  for _ in {1..300}; do
    if pg_isready -q -d "$DATABASE_URL"; then break; fi
    sleep 0.2
  done
fi

# Runs a command in a folder, in the background.
start() {
  local folder="$1"; shift
  (cd "$folder" && exec "$@") &
  apps+=($!)
}
runs() { [[ "$ROLE" == all || "$ROLE" == "$1" ]]; }

if [[ "$MODE" == production ]]; then
  # The compiled code
  api=/app/apps/api
  web=/app/apps/web/.next/standalone/apps/web
  migrate=(node dist/migrate.js)
  seed=(node dist/seed.js)
  server=(node dist/server.js)
  worker=(node dist/worker.js)
  website=(env HOSTNAME=0.0.0.0 PORT=3000 node server.js)
else
  # The source code, reloaded on every change
  api=/app/apps/api
  web=/app/apps/web
  migrate=(npm run migrate)
  seed=(npm run seed)
  server=(npm run dev)
  worker=(npm run worker)
  website=(npm run dev)
fi

if runs setup; then
  (cd "$api" && "${migrate[@]}")
  # Does nothing unless the database is new. Set SEED=false for a real company.
  [[ "${SEED:-true}" != true ]] || (cd "$api" && "${seed[@]}")
fi
if runs api; then start "$api" "${server[@]}"; fi
if runs worker; then start "$api" "${worker[@]}"; fi
if runs web; then start "$web" "${website[@]}"; fi

if [[ "$ROLE" == setup ]]; then
  stop
  exit 0
fi

wait -n || true
echo 'A process stopped, so the container stops too' >&2
stop
exit 1
