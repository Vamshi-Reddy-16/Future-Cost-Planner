import json

from scripts.import_official_housing import import_csv


def test_official_import_preserves_fiscal_period_mapping(tmp_path):
    source = tmp_path / "source.csv"
    source.write_text("period,index\nQ1:2024-25,100\nQ4:2024-25,104\n", encoding="utf-8")
    rows = import_csv(source)
    assert rows[0]["period"] == "2024-Q2"
    assert rows[0]["source_period"] == "Q1:2024-25"
    assert rows[1]["period"] == "2025-Q1"


def test_candidate_is_not_verified_by_import(tmp_path, monkeypatch):
    source = tmp_path / "source.csv"
    output = tmp_path / "candidate.json"
    source.write_text("period,index\n2024-Q1,100\n", encoding="utf-8")
    monkeypatch.setattr("sys.argv", ["import_official_housing.py", str(source), "--output", str(output), "--source-url", "https://official.example/export", "--dataset-identifier", "series-1", "--retrieval-date", "2026-12-26", "--base-year", "2022-23=100", "--geographic-coverage", "All India"])
    from scripts.import_official_housing import main
    main()
    payload = json.loads(output.read_text(encoding="utf-8"))
    assert payload["verification_status"] == "pending_reconciliation"
    assert payload["base_year"] == "2022-23=100"
