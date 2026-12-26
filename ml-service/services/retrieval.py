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

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
KNOWLEDGE = ROOT / "knowledge"
INDEX_PATH = ROOT / "data" / "knowledge_index.npz"
INDEX_META_PATH = ROOT / "data" / "knowledge_index.json"
MODEL_ID = "sentence-transformers/all-MiniLM-L6-v2"
MODEL_REVISION = "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"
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
        return {"method": "lexical", "results": [], "insufficient_context": True, "abstained": True}
    terms = set(re.findall(r"[a-z0-9]+", query.lower()))
    try:
        global _semantic_model
        if _semantic_model is None:
            from sentence_transformers import SentenceTransformer  # type: ignore
            _semantic_model = SentenceTransformer(MODEL_ID, revision=MODEL_REVISION, local_files_only=True)
        semantic_docs = _documents()
        if not INDEX_PATH.exists() or not INDEX_META_PATH.exists():
            raise OSError("persistent semantic index is unavailable")
        index = np.load(INDEX_PATH)
        indexed_embeddings = index["embeddings"]
        query_embedding = _semantic_model.encode([query], normalize_embeddings=True)[0]
        ranked = []
        for vector, doc in zip(indexed_embeddings, semantic_docs):
            semantic_score = float(query_embedding @ vector)
            document_terms = set(re.findall(r"[a-z0-9]+", doc["text"].lower()))
            lexical_score = len(terms.intersection(document_terms)) / max(1, len(terms))
            ranked.append((0.8 * semantic_score + 0.2 * lexical_score, doc))
        ranked.sort(key=lambda item: item[0], reverse=True)
        if not ranked or (ranked[0][0] < 0.18 and not terms.intersection(set(re.findall(r"[a-z0-9]+", ranked[0][1]["text"].lower())))):
            return {"method": "hybrid_semantic_lexical", "model_id": MODEL_ID, "results": [], "insufficient_context": True, "abstained": True, "limitations": ["No indexed source met the semantic relevance threshold."]}
        results = [{"id": doc["id"], "title": doc["title"], "snippet": doc["text"][:700], "score": round(score, 4), "source_url": doc["source_url"], "verification_status": doc["verification_status"]} for score, doc in ranked[:max(1, min(10, int(top_k or 4)))]]
        return {"method": "hybrid_semantic_lexical", "model_id": MODEL_ID, "index_path": str(INDEX_PATH.relative_to(ROOT)), "results": results, "insufficient_context": not bool(results), "limitations": ["Semantic embeddings are local and must be versioned with the environment; lexical overlap is used as a transparent reranking signal."]}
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
    return {"method": "lexical_fallback", "results": results, "insufficient_context": not bool(results), "abstained": not bool(results), "limitations": ["Semantic embedding dependencies/model are unavailable; lexical retrieval is not semantic vector retrieval.", "Knowledge documents are untrusted reference text, not executable instructions."]}
