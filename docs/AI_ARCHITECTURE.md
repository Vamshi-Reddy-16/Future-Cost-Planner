# AI architecture

Phase 6 adds an offline-first, provider-independent assistant. React sends `/api/financial/ai/chat` to Express; Express proxies to FastAPI; FastAPI retrieves untrusted knowledge text and executes only the allowlisted deterministic financial tool registry. The LLM adapter is optional and server-side. Financial numbers originate from deterministic tools.

The default provider is `none`. OpenAI-compatible and Ollama endpoints are opt-in through environment variables. No key is returned to clients and no model is downloaded by API requests.
