#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 2 || $# -gt 3 ]]; then
  echo 'Usage: scripts/install-combined.sh OW_COMPOSE_ROOT OW_PERSONAL_SCORES_ROOT [PRIVATE_COMPOSE_OVERRIDE]' >&2
  exit 2
fi

stock=$(cd "$1" && pwd -P)
scores=$(cd "$2" && pwd -P)
charts=$(cd "$(dirname "$0")/.." && pwd -P)
if [[ ! -f "$stock/docker-compose.yml" || ! -f "$stock/frontend/.env" ||
      ! -f "$scores/portal/apply.py" || ! -f "$scores/portal/compose.yml" ]]; then
  echo 'Expected stock docker-compose.yml and frontend/.env, and a My scores checkout with its portal overlay.' >&2
  exit 2
fi
private_override=
if [[ $# -eq 3 ]]; then
  private_override=$(cd "$(dirname "$3")" && pwd -P)/$(basename "$3")
fi

docker info --format '{{.ServerVersion}}' >/dev/null
umask 077
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
curl --fail --silent --show-error --location \
  https://codeload.github.com/the-momentum/open-wearables/tar.gz/183e8cc4f6de897dbd288c93d49a691f2cf721ae \
  -o "$stage/source.tar.gz"
tar -xzf "$stage/source.tar.gz" --strip-components=1 -C "$stage"
cp "$stock/frontend/.env" "$stage/frontend/.env"

# Both patchers run in containers. The image build installs the portal dependencies.
docker run --rm --user "$(id -u):$(id -g)" -v "$stage:/upstream" -v "$scores:/scores:ro" \
  python:3.13-slim python /scores/portal/apply.py /upstream
docker run --rm --user "$(id -u):$(id -g)" -v "$stage:/upstream" -v "$charts:/charts:ro" \
  node:24-slim node /charts/scripts/apply-portal.mjs /upstream --archive --skip-install

# The pinned frontend uses runtime environment variables. Bake only the public address
# as an image default. The stock .dockerignore keeps the copied .env out of the context.
OW_COMBINED_PUBLIC_API=$(docker run --rm --user "$(id -u):$(id -g)" -v "$stage/frontend/.env:/frontend.env:ro" \
  node:24-slim node --input-type=module -e '
    import { readFileSync } from "node:fs";
    import { parseEnv } from "node:util";
    try {
      const value = parseEnv(readFileSync("/frontend.env", "utf8")).VITE_API_URL;
      const url = new URL(value);
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error();
      process.stdout.write(url.href.replace(/\/+$/, ""));
    } catch {
      console.error("Set VITE_API_URL to a public HTTP(S) base address in frontend/.env.");
      process.exitCode = 2;
    }
  ')
export OW_COMBINED_PUBLIC_API
export OW_PERSONAL_SCORES_DIR="$scores"
export OW_COMBINED_FRONTEND="$stage/frontend"

cat >> "$stage/frontend/Dockerfile" <<'DOCKERFILE'

ARG OW_COMBINED_PUBLIC_API
ENV VITE_API_URL=${OW_COMBINED_PUBLIC_API}
DOCKERFILE

cat > "$stage/combined.yml" <<'COMPOSE'
services:
  frontend:
    build: !override
      context: ${OW_COMBINED_FRONTEND:?}
      dockerfile: Dockerfile
      args:
        OW_COMBINED_PUBLIC_API: ${OW_COMBINED_PUBLIC_API:?}
    image: open-wearables-portal-combined:0.11.0
COMPOSE

cd "$stock"
compose=(docker compose -f docker-compose.yml -f "$scores/portal/compose.yml" -f "$stage/combined.yml")
if [[ -n "$private_override" ]]; then compose+=(-f "$private_override"); fi
"${compose[@]}" config --quiet
"${compose[@]}" up -d --build --no-deps ow-personal-scores frontend
