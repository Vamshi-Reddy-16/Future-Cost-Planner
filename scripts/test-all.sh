#!/bin/sh
set -eu

PROJECT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)

(cd "$PROJECT_DIR/packages/financial-engine" && node --test)
(cd "$PROJECT_DIR/ml-service" && ./venv/bin/python -m pytest -q)
(cd "$PROJECT_DIR/ml-service" && ./venv/bin/python scripts/evaluate_retrieval.py)
(cd "$PROJECT_DIR/backend" && NODE_ENV=test npm test)
(cd "$PROJECT_DIR/backend" && npm run test:integration)
(cd "$PROJECT_DIR/frontend" && npm test)
(cd "$PROJECT_DIR/frontend" && npm run build)
(cd "$PROJECT_DIR/frontend" && npm run test:visual -- --reporter=line)
(cd "$PROJECT_DIR/frontend" && ./node_modules/.bin/playwright test visual-tests/journeys.spec.js --reporter=line)
