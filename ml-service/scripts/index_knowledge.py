"""Build the persistent local semantic index and provenance record."""
import json
import hashlib
import os
from pathlib import Path

import numpy as np

from sentence_transformers import SentenceTransformer

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "knowledge" / "manifest.json").read_text(encoding="utf-8"))
missing = [item["path"] for item in manifest["documents"] if not (root / "knowledge" / item["path"]).exists()]
if missing:
    raise SystemExit(f"Missing knowledge documents: {', '.join(missing)}")

model_id = os.getenv("EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2")
model_revision = os.getenv("EMBEDDING_MODEL_REVISION", "1110a243fdf4706b3f48f1d95db1a4f5529b4d41")
model = SentenceTransformer(model_id, revision=model_revision, local_files_only=False)
texts = [(root / "knowledge" / item["path"]).read_text(encoding="utf-8") for item in manifest["documents"]]
embeddings = model.encode(texts, normalize_embeddings=True)
data_dir = root / "data"
data_dir.mkdir(exist_ok=True)
index_path = data_dir / "knowledge_index.npz"
meta_path = data_dir / "knowledge_index.json"
np.savez_compressed(index_path, embeddings=np.asarray(embeddings, dtype=np.float32))

def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()

metadata = {
    "schema_version": "1.0",
    "model_id": model_id,
    "model_revision": model_revision,
    "embedding_dimension": int(embeddings.shape[1]),
    "document_manifest_version": manifest["version"],
    "documents": [item["id"] for item in manifest["documents"]],
    "index_sha256": sha256(index_path),
}
meta_path.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
print(json.dumps({"indexed_documents": len(texts), "index": str(index_path), "metadata": metadata}, indent=2))
