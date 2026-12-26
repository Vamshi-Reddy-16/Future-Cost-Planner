"""Validate the checked-in offline knowledge manifest.

This command is intentionally explicit; normal API requests never write an index.
"""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "knowledge" / "manifest.json").read_text(encoding="utf-8"))
missing = [item["path"] for item in manifest["documents"] if not (root / "knowledge" / item["path"]).exists()]
if missing:
    raise SystemExit(f"Missing knowledge documents: {', '.join(missing)}")
print(f"Validated {len(manifest['documents'])} offline knowledge documents; no files written.")
