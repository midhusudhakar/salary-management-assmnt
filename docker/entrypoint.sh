#!/usr/bin/env bash
# Starts everything in the container and watches it. If one process stops, the container stops too,
# so that Docker or Kubernetes notices and starts it again.
set -Eeuo pipefail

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
if [[ -z "${DATABASE_URL:-}" ]]; then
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

# Wait up to 60 seconds for the database, wherever it runs.
for _ in {1..300}; do
  if pg_isready -q -d "$DATABASE_URL"; then break; fi
  sleep 0.2
done

npm run migrate -w api
npm run seed -w api # does nothing unless the database is new
npm run dev -w api &
apps+=($!)
npm run dev -w web &
apps+=($!)

wait -n || true
echo 'A process stopped, so the container stops too' >&2
stop
exit 1
