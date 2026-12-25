#!/usr/bin/env bash
# Starts a fresh application only for the tests, runs them, and removes it again.
# Your development and production data are never touched, because this has its own project name and port.
# Usage: scripts/run-tests.sh api    or    scripts/run-tests.sh ui
set -uo pipefail
cd "$(dirname "$0")/.."

suite="${1:?Usage: scripts/run-tests.sh api|ui}"
export PORT="${TEST_PORT:-3100}"
app() { docker compose -p salary-manager-test -f compose.prod.yaml "$@"; }

trap 'app down -v >/dev/null 2>&1' EXIT
app down -v >/dev/null 2>&1
rm -rf reports && mkdir -p reports

[ -d tests/node_modules/@playwright/test ] || npm ci --prefix tests || exit 1

echo "Starting a fresh application on http://localhost:$PORT"
if ! app up -d --wait; then
  app logs | tail -50
  exit 1
fi

if [ "$suite" = api ]; then
  echo 'Deleting employee 1 and restarting, so that the tests can check that nothing is seeded again'
  curl -fsS -X DELETE "http://localhost:$PORT/api/v1/employees/1" && app restart && app up -d --wait || exit 1
  image=salary-manager # our own image has the right Node.js version
else
  # The official image with a browser, in the same version as the Playwright package.
  version="$(grep -m1 '"version"' tests/node_modules/@playwright/test/package.json | cut -d'"' -f4)"
  image="mcr.microsoft.com/playwright:v$version-noble"
fi

# Playwright runs in a container, so it doesn't matter which Node.js version this machine has.
# It shares the network of the application, which it finds at http://localhost:3000.
docker run --rm --network "container:$(app ps -q app)" --ipc=host --user "$(id -u):$(id -g)" \
  -v "$PWD:/work" -w /work/tests -e CI -e HOME=/tmp --entrypoint node "$image" \
  node_modules/@playwright/test/cli.js test --project="$suite"
result=$?

app logs --no-color > reports/application.log 2>&1
echo 'Report: reports/html/index.html'
exit $result
