"""Provenance and integrity helpers for local historical snapshots."""

import hashlib
import json
import os
from typing import Any, Dict


def _sha256(path: str) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load_provenance_manifest(data_dir: str) -> Dict[str, Any]:
    path = os.path.join(data_dir, "provenance_manifest.json")
    try:
        with open(path, "r", encoding="utf-8") as handle:
            return json.load(handle)
    except (OSError, json.JSONDecodeError):
        return {"datasets": {}}


def get_dataset_provenance(asset: str, data_dir: str, snapshot_path: str) -> Dict[str, Any]:
    normalized = "car" if str(asset).lower().strip() == "car" else "flat"
    manifest = load_provenance_manifest(data_dir)
    record = dict(manifest.get("datasets", {}).get(normalized, {}))
    record.setdefault("manifest_version", manifest.get("manifest_version", "unknown"))
    expected = record.get("snapshot_sha256")
    actual = None
    if os.path.exists(snapshot_path):
        try:
            actual = _sha256(snapshot_path)
        except OSError:
            actual = None

    integrity_matches = bool(expected and actual and expected == actual)
    status = record.get("verification_status", "unverified")
    is_verified_official = status == "verified" and integrity_matches
    record.update(
        {
            "verification_status": "verified" if is_verified_official else "unverified",
            "is_verified_official": is_verified_official,
            "integrity_sha256": actual,
            "integrity_matches_manifest": integrity_matches,
        }
    )
    if not is_verified_official and not record.get("verification_note"):
        record["verification_note"] = "No verified provenance record is available for this snapshot."
    return record
