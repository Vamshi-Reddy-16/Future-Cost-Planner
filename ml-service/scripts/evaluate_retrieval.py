"""Evaluate retrieval recall, ranking and citation completeness on a fixed query set."""
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from services.retrieval import retrieve

fixture = root / "tests" / "fixtures" / "rag_eval.json"
queries = json.loads(fixture.read_text(encoding="utf-8"))
ks = (1, 3, 4)
hits = {k: 0 for k in ks}
reciprocal_ranks = []
citation_total = 0
citation_correct = 0
rows = []
for item in queries:
    result = retrieve(item["query"], top_k=4)
    ranked = result["results"]
    ids = [row["id"] for row in ranked]
    expected = set(item["expected_ids"])
    for k in ks:
        if expected.intersection(ids[:k]):
            hits[k] += 1
    rank = next((index + 1 for index, value in enumerate(ids) if value in expected), None)
    reciprocal_ranks.append(0 if rank is None else 1 / rank)
    for row in ranked:
        citation_total += 1
        if row.get("source_url") and row.get("verification_status"):
            citation_correct += 1
    rows.append({"query": item["query"], "expected_ids": item["expected_ids"], "returned_ids": ids, "method": result["method"]})
count = len(queries)
report = {
    "query_count": count,
    "metrics": {
        "recall_at_1": hits[1] / count,
        "recall_at_3": hits[3] / count,
        "recall_at_4": hits[4] / count,
        "mrr": sum(reciprocal_ranks) / count,
        "citation_accuracy": citation_correct / citation_total if citation_total else 0,
    },
    "methods": sorted({row["method"] for row in rows}),
    "rows": rows,
}
output = root / "reports" / "retrieval_evaluation.json"
output.parent.mkdir(exist_ok=True)
output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
print(json.dumps({key: value for key, value in report.items() if key != "rows"}, indent=2))
