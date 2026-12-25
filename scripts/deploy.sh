#!/usr/bin/env bash
# Starts the live version on this machine and prints its public link. Running it again updates the app
# and keeps the data, the password and the link.
set -euo pipefail
cd "$(dirname "$0")/.."

live() { docker compose -f deploy/compose.yaml "$@"; }

# The first time, choose a password. Only a scrambled version of it is saved.
if [ ! -s deploy/.env ]; then
  while true; do
    read -rsp 'Choose a password for the website (at least 10 characters): ' password; echo
    [ "${#password}" -lt 10 ] || break
    echo 'That is too short.'
  done
  hash="$(printf '%s\n' "$password" | docker run --rm -i caddy:2 caddy hash-password)"
  (umask 077; printf "SITE_USER='hr'\nSITE_PASSWORD_HASH='%s'\n" "$hash" > deploy/.env)
fi

live up -d --wait

echo 'Waiting for the public link'
link=''
for _ in {1..30}; do
  # Every start of the tunnel gets a new link, so read only the messages since the last start.
  tunnel="$(live ps -aq tunnel)"
  link="$(docker logs --since "$(docker inspect -f '{{.State.StartedAt}}' "$tunnel")" "$tunnel" 2>&1 | grep -oE 'https://[a-z0-9]+(-[a-z0-9]+)+\.trycloudflare\.com' | tail -1 || true)"
  [ -z "$link" ] || break
  sleep 2
done
if [ -z "$link" ]; then
  echo 'Cloudflare gave no link. These are the last messages of the tunnel:' >&2
  live logs --no-color --tail 10 tunnel >&2
  exit 1
fi

# Without a password the website must answer 401. A new link can take a moment to work everywhere.
status=''
for _ in {1..12}; do
  sleep 5
  status="$(curl -s -o /dev/null -m 10 -w '%{http_code}' "$link" || true)"
  [ "$status" != 401 ] || break
done

case "$status" in
  401) echo "Live: $link" ;;
  200)
    echo 'The website answers without a password, so it is stopped again.' >&2
    live down
    exit 1
    ;;
  *) echo "The link doesn't answer yet. Try it in your browser in a few minutes: $link" ;;
esac
echo "Sign in as hr with your password. The link works while this machine is on and online."
