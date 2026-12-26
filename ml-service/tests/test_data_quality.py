from datetime import date

from services.preprocessing import freshness_report


def test_freshness_report_is_deterministic_and_explicit():
    records = [{"date": "2024-10-01"}]
    report = freshness_report(records, max_age_days=365, now=date(2026, 1, 1))
    assert report["status"] == "stale"
    assert report["latest_observation_date"] == "2024-10-01"
    assert report["age_days"] > 365


def test_freshness_report_does_not_guess_missing_dates():
    assert freshness_report([], now=date(2026, 1, 1))["status"] == "unknown"
