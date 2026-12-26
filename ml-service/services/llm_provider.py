"""Provider-independent, server-side LLM adapter.

Providers are opt-in. A configured provider is not described as operational until a
request succeeds; credentials are never returned by this module.
"""
from __future__ import annotations

import json
import os
from typing import Any, Dict, Optional

import httpx


class LLMProvider:
    def __init__(self, env: Optional[Dict[str, str]] = None):
        env = env or os.environ
        self.provider = env.get("LLM_PROVIDER", "none").strip().lower()
        self.base_url = env.get("LLM_BASE_URL", "").rstrip("/")
        self.model = env.get("LLM_MODEL", "").strip()
        self.api_key = env.get("LLM_API_KEY", "")
        self.timeout = max(1.0, min(60.0, float(env.get("LLM_TIMEOUT_SECONDS", "15"))))
        self.max_retries = max(0, min(2, int(env.get("LLM_MAX_RETRIES", "1"))))

    def status(self) -> Dict[str, Any]:
        configured = self.provider in {"openai_compatible", "ollama"} and bool(self.base_url and self.model)
        return {"provider": self.provider, "configured": configured, "operational": False, "model": self.model or None, "message": "Provider not configured" if not configured else "Configured but not live-verified"}

    def complete_json(self, system: str, user: str) -> Dict[str, Any]:
        status = self.status()
        if not status["configured"]:
            raise RuntimeError("No LLM provider is configured")
        url = self.base_url + ("/api/chat" if self.provider == "ollama" else "/v1/chat/completions")
        headers = {"Content-Type": "application/json"}
        if self.api_key and self.provider != "ollama":
            headers["Authorization"] = f"Bearer {self.api_key}"
        if self.provider == "ollama":
            payload = {"model": self.model, "stream": False, "format": "json", "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
        else:
            payload = {"model": self.model, "temperature": 0, "response_format": {"type": "json_object"}, "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
        last = None
        for _ in range(self.max_retries + 1):
            try:
                response = httpx.post(url, headers=headers, json=payload, timeout=self.timeout)
                response.raise_for_status()
                body = response.json()
                content = body.get("message", {}).get("content") if self.provider == "ollama" else body.get("choices", [{}])[0].get("message", {}).get("content")
                parsed = json.loads(content) if isinstance(content, str) else content
                if not isinstance(parsed, dict) or not isinstance(parsed.get("message", ""), str):
                    raise ValueError("Provider returned invalid structured output")
                return parsed
            except Exception as exc:  # provider failure is handled by deterministic orchestration
                last = exc
        raise RuntimeError(f"LLM provider request failed: {last}")
