#!/usr/bin/env bash
# Installs what this project needs and is missing on this machine. For Ubuntu, Debian and macOS.
# It never replaces a Node.js that is already here. Version 18 is enough, because the app and its tests run in containers.
set -euo pipefail

has_docker() { docker compose version >/dev/null 2>&1 && docker buildx version >/dev/null 2>&1; }
has_node() { command -v node >/dev/null && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 18 ]; }

case "$(uname -s)" in
  Darwin)
    has_docker || brew install --cask docker
    has_node || { brew install node@22 && brew link --overwrite --force node@22; }
    ;;
  Linux)
    if ! has_docker; then
      curl -fsSL https://get.docker.com | sudo sh
      sudo usermod -aG docker "$USER"
      echo 'Sign out and in again, so that you can use Docker without sudo.'
    fi
    if ! has_node; then
      curl -fsSL https://deb.nodesource.com/setup_22.x | sudo bash -
      sudo apt-get install -y nodejs
    fi
    ;;
  *)
    echo 'Please install Docker and Node.js 22 yourself.' >&2
    exit 1
    ;;
esac

npm ci
npm ci --prefix tests
echo "USER_ID=$(id -u)" > .env # so files that the container writes belong to you
echo 'Ready. Start the application with: make dev'
