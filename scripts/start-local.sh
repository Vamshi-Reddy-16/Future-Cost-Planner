#!/bin/sh
set -eu

PROJECT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)

command -v node >/dev/null 2>&1 || { echo "Node.js is required." >&2; exit 1; }
command -v python3 >/dev/null 2>&1 || { echo "Python 3 is required." >&2; exit 1; }

echo "Start these commands in three terminals:"
echo "1) cd '$PROJECT_DIR/ml-service' && ./venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8000"
echo "2) cd '$PROJECT_DIR/backend' && PORT=5001 ML_SERVICE_URL=http://127.0.0.1:8000 node app.js"
echo "3) cd '$PROJECT_DIR/frontend' && npm run dev"
