#!/usr/bin/env python3
"""Fetch an explicitly supplied official extract without interpreting it.

The command stores the response bytes and a provenance sidecar. It does not
authenticate, parse, transform, or mark observations as verified. This makes
manual downloads from protected portals auditable while keeping ingestion
deterministic.
"""
import argparse
import hashlib
import json
import urllib.request
from datetime import date, datetime, timezone
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--dataset-identifier", required=True)
    parser.add_argument("--retrieval-date", help="Actual retrieval date YYYY-MM-DD; defaults to UTC today")
    args = parser.parse_args()
    retrieval_date = args.retrieval_date or datetime.now(timezone.utc).date().isoformat()
    date.fromisoformat(retrieval_date)
    request = urllib.request.Request(args.url, headers={"User-Agent": "Future-Cost-Planner-data-ingestion/2.0"})
    with urllib.request.urlopen(request, timeout=60) as response:
        content = response.read()
        status = getattr(response, "status", 200)
        content_type = response.headers.get("Content-Type", "")
    if status < 200 or status >= 300:
        raise RuntimeError(f"official source returned HTTP {status}")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(content)
    digest = hashlib.sha256(content).hexdigest()
    sidecar = args.output.with_name(args.output.name + ".provenance.json")
    sidecar.write_text(json.dumps({
        "dataset_identifier": args.dataset_identifier,
        "source_url": args.url,
        "retrieval_date": retrieval_date,
        "retrieval_timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "http_status": status,
        "content_type": content_type,
        "raw_file": args.output.name,
        "sha256": digest,
        "verification_status": "downloaded_unverified",
        "note": "Raw response only. Parse and reconcile against the official extract before any forecasting use.",
    }, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"raw_file": str(args.output), "provenance_file": str(sidecar), "sha256": digest, "verification_status": "downloaded_unverified"}, indent=2))


if __name__ == "__main__":
    main()
