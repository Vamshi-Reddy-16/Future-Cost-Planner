# Local and Deployment Preparation

## Local processes

```bash
cd ml-service && ./venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8000
cd backend && PORT=5001 ML_SERVICE_URL=http://127.0.0.1:8000 node app.js
cd frontend && npm run dev
```

Copy the `.env.example` file in each service only when overrides are required. Never commit `.env` files or credentials.

## Docker Compose preparation

`docker-compose.yml` defines FastAPI, Express and an Nginx-served Vite build. Validate/build it with Docker if Docker is installed:

```bash
docker compose config
docker compose build
docker compose up
```

Container execution was not performed in this environment. The frontend container uses an explicit `VITE_API_URL` build argument because Vite variables are compile-time values. The backend container uses the Compose service name `ml-service`.

## Public-beta safety configuration

```text
PUBLIC_BETA_HOUSING_ONLY=true
PUBLIC_REQUIRE_VERIFIED_HOUSING_DATA=true
FEATURE_AUTOMOBILE_PLANNING=false
FEATURE_AI_ASSISTANT=false
FEATURE_MONTE_CARLO=false
FEATURE_ACCOUNT_PERSISTENCE=false
FEATURE_EXPERIMENTAL_FORECASTING=false
```

These defaults are also present in `docker-compose.yml`. Do not enable persistence until Mongoose, MongoDB backups, owner-isolation tests and HTTPS cookie behavior are verified.

## Hosting recommendation

For a student portfolio demonstration, host the static frontend separately and run Express and FastAPI as two private/internal services where the platform supports service-to-service networking. A single VM or a managed container platform is simpler than introducing a database or authentication layer. Provider pricing and availability were not assessed and no deployment was made.
