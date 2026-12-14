#!/bin/sh
set -eu

command -v curl >/dev/null 2>&1 || { echo "curl is required." >&2; exit 1; }

echo "Python ML service:"
curl --fail --silent http://127.0.0.1:8000/health
printf '\nExpress backend: '\nprintf '\n'
curl --fail --silent http://127.0.0.1:5001/api/health
printf '\n'
