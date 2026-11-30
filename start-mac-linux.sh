#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
command -v node >/dev/null || { echo 'Install Node.js 22 or newer first.'; exit 1; }
[ -f .env ] || cp .env.example .env
printf '%s\n' 'Open http://localhost:3000 in your browser. Press Ctrl+C to stop.'
exec node server.mjs
