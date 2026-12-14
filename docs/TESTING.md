# Testing and QA

## Automated checks

```bash
./scripts/test-all.sh
```

The current local baseline is Python 18 tests, frontend 66 tests, and backend 40 tests. The backend includes dependency-injected and socket-based integration coverage. Socket-based tests require permission to bind local ports; if a restricted environment reports `listen EPERM`, run the same command on macOS.

Final sandbox execution recorded Python `18/18`, frontend `66/66`, production build success, and 8/8 socket-free backend integration checks. The backend full suite reached 21 passing tests before 4 socket tests were blocked and 15 were cancelled by the sandbox. npm registry audits were blocked by DNS and `pip-audit` was unavailable.

## Important scenarios

Coverage includes flat and car calculations, zero interest, zero salary growth, invalid inputs, fallback when Express or FastAPI is unavailable, timeout and malformed ML responses, verified mock historical data, unverified snapshots and synthetic sample mode. The frontend build is part of the final check.

## Manual smoke test

Start the three services using [DEPLOYMENT.md](DEPLOYMENT.md), then run:

```bash
./scripts/check-services.sh
curl -s "http://127.0.0.1:8000/forecast?asset=flat&years=5" | python3 -m json.tool
curl -s "http://127.0.0.1:8000/forecast?asset=car&years=5" | python3 -m json.tool
```

In the browser, test a flat and car plan, switch salary growth to 0% and 1%, stop FastAPI, stop Express, restore them, and confirm the status banners and deterministic results change accordingly.

Visual responsive testing at 320, 375, 430, 768, 1024, 1280 and 1440 pixels still requires a real browser session; no visual automation result is claimed here.
