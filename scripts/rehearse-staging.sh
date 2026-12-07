#!/usr/bin/env bash
# Disposable Compose project on an isolated Linux GitHub runner, without publishing images.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted ]]
[[ "${GITHUB_REPOSITORY:-}" == vohuunghiaah/brewlite_v01 ]]
[[ "${GITHUB_SHA:-}" =~ ^[a-f0-9]{40}$ ]]
umask 077
scratch="$(mktemp -d)"
project="brewlite-v01-drill-$(openssl rand -hex 8)"
export POSTGRES_DB=brewlite_v01_release_test POSTGRES_USER=brewlite_v01_release
export POSTGRES_PASSWORD="$(openssl rand -hex 32)" JWT_SECRET="$(openssl rand -hex 48)"
export API_CONTAINER="$project-api" DB_CONTAINER="$project-db" CADDY_CONTAINER="$project-caddy" WEB_CONTAINER="$project-web"
export API_IMAGE_REF="$project-api:$GITHUB_SHA" WEB_IMAGE_REF="$project-web:$GITHUB_SHA"
export DOMAIN=localhost CADDY_HOSTS=localhost FRONTEND_URL=https://localhost:28443
export RELEASE_ORIGIN="$FRONTEND_URL" RELEASE_CA="$scratch/root.crt"
export PAYMENT_PROVIDER=disabled
touch "$scratch/empty.env"
compose() { docker compose --env-file "$scratch/empty.env" -f compose.staging.yml -p "$project" "$@"; }
compose config --format json | node scripts/verify-release-model.mjs
docker build --target runner -t "$API_IMAGE_REF" apps/api
docker build --target runner --build-arg NEXT_PUBLIC_API_URL=/api -t "$WEB_IMAGE_REF" apps/web
# Only generated project names can reach this cleanup path.
cleanup() {
  if [[ "$project" =~ ^brewlite-v01-drill-[a-f0-9]{16}$ ]]; then
    compose down --volumes --timeout 30
  fi
}
trap cleanup EXIT
compose up -d --wait --wait-timeout 180
compose exec -T api node dist/prepare-database.js migrate
for attempt in {1..30}; do
  if docker cp "$CADDY_CONTAINER:/data/caddy/pki/authorities/local/root.crt" "$RELEASE_CA" 2>/dev/null; then break; fi
  sleep 1
done
test -s "$RELEASE_CA"
node scripts/probe-release.mjs
curl --cacert "$RELEASE_CA" -fsS "$RELEASE_ORIGIN/api/health?private=brewlite-redaction-canary" >/dev/null
compose logs --no-color caddy > "$scratch/access.log"
if grep -q 'brewlite-redaction-canary' "$scratch/access.log"; then echo 'Unsafe access log'; exit 1; fi
grep -q 'http.log.access' "$scratch/access.log"
compose stop db
if node scripts/probe-release.mjs >"$scratch/outage.json" 2>"$scratch/outage-alert"; then exit 1; fi
grep -q 'readiness failed' "$scratch/outage-alert"
grep -q '"status":503' "$scratch/outage.json"
compose up -d --wait --wait-timeout 120 db
node scripts/probe-release.mjs
compose stop -t 35 api
result="$(docker inspect -f '{{.State.ExitCode}}' "$API_CONTAINER")"
[[ "$result" == 0 || "$result" == 143 ]]
compose up -d --wait --wait-timeout 120 api
node scripts/probe-release.mjs
echo 'Staging drill passed: HTTPS, redacted logs, migrations, 503 alert, recovery and graceful API restart.'
