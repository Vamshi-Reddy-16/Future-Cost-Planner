# AI setup

AI is optional. Deterministic planning and offline lexical retrieval remain available without a provider.

For an OpenAI-compatible service, set these variables for FastAPI: `LLM_PROVIDER=openai_compatible`, `LLM_BASE_URL=https://your-compatible-endpoint`, `LLM_MODEL=your-model-name`, `LLM_API_KEY=server-only-secret`, `LLM_TIMEOUT_SECONDS=15`, and `LLM_MAX_RETRIES=1`.

For local Ollama, use `LLM_PROVIDER=ollama`, `LLM_BASE_URL=http://127.0.0.1:11434`, and a model already installed locally. The project does not download models automatically. `GET /ai/health` reports configuration only; operational status requires a successful provider request.

Run `ml-service/venv/bin/python ml-service/scripts/index_knowledge.py` to validate the offline knowledge manifest.
