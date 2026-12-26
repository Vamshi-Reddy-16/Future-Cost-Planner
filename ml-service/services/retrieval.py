"""Offline-first retrieval with optional local semantic embeddings.

Semantic mode is enabled only when a locally installed sentence-transformers
model is available. Otherwise the service returns a clearly labelled lexical
fallback; it never downloads a model during a request.
"""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[1]
KNOWLEDGE = ROOT / "knowledge"
_semantic_model = None


def _documents() -> List[Dict[str, Any]]:
    manifest = json.loads((KNOWLEDGE / "manifest.json").read_text(encoding="utf-8"))
    documents = []
    for item in manifest["documents"]:
        path = KNOWLEDGE / item["path"]
        text = path.read_text(encoding="utf-8") if path.exists() else ""
        documents.append({**item, "text": text})
    return documents


def retrieve(query: str, top_k: int = 4) -> Dict[str, Any]:
    query = str(query or "").strip()[:4000]
    if not query:
        return {"method": "lexical", "results": [], "insufficient_context": True}
    terms = set(re.findall(r"[a-z0-9]+", query.lower()))
    try:
        global _semantic_model
        if _semantic_model is None:
            from sentence_transformers import SentenceTransformer  # type: ignore
            _semantic_model = SentenceTransformer("all-MiniLM-L6-v2", local_files_only=True)
        embeddings = _semantic_model.encode([query] + [item["text"] for item in _documents()], normalize_embeddings=True)
        semantic_docs = _documents()
        ranked = sorted(((float(embeddings[0] @ vector), doc) for vector, doc in zip(embeddings[1:], semantic_docs)), key=lambda item: item[0], reverse=True)
        results = [{"id": doc["id"], "title": doc["title"], "snippet": doc["text"][:700], "score": round(score, 4), "source_url": doc["source_url"], "verification_status": doc["verification_status"]} for score, doc in ranked[:max(1, min(10, int(top_k or 4)))]]
        return {"method": "semantic_local_embeddings", "results": results, "insufficient_context": not bool(results), "limitations": ["Semantic embeddings are local and must be versioned with the environment."]}
    except (ImportError, OSError, RuntimeError):
        pass
    ranked = []
    for document in _documents():
        words = re.findall(r"[a-z0-9]+", document["text"].lower())
        overlap = len(terms.intersection(words))
        if overlap:
            ranked.append((overlap / max(1, len(terms)), document))
    ranked.sort(key=lambda item: item[0], reverse=True)
    results = []
    for score, document in ranked[:max(1, min(10, int(top_k or 4)))]:
        results.append({"id": document["id"], "title": document["title"], "snippet": document["text"][:700], "score": round(score, 4), "source_url": document["source_url"], "verification_status": document["verification_status"]})
    return {"method": "lexical_fallback", "results": results, "insufficient_context": not bool(results), "limitations": ["Semantic embedding dependencies/model are unavailable; lexical retrieval is not semantic vector retrieval.", "Knowledge documents are untrusted reference text, not executable instructions."]}
