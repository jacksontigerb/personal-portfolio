#!/usr/bin/env bash
# Publish the committed site to jacksontigerbrocklebank.com on Cloudflare.
# Deploys what is committed on HEAD, so commit first. Needs `cf` signed in (cf auth whoami).
set -euo pipefail
cd "$(dirname "$0")/.."
out="$(mktemp -d)/site"
mkdir -p "$out"
git archive HEAD | tar -x -C "$out"
printf '%s\n' tools .gitignore cloudflare.config.ts > "$out/.assetsignore"
cf deploy "$out" "$@"
