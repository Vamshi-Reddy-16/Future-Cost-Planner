from scripts.benchmark_forecasting import benchmark

def test_outer_target_never_influences_same_fold_prediction_or_interval():
    rows = [{"year": 2010+i//4, "quarter": i%4+1, "period": f"{2010+i//4}-Q{i%4+1}", "index": 100+i} for i in range(24)]
    original = benchmark(rows, 4)
    changed = [dict(row) for row in rows]
    changed[15]["index"] = 900
    altered = benchmark(changed, 4)
    first, other = original["folds"][0], altered["folds"][0]
    assert first["predictions"] == other["predictions"]
    assert first["selected_model"] == other["selected_model"]
    assert first["actual"] != other["actual"]
    assert first["interval_radius_index_points"] is None
    assert original["fold_count"] == 3
    assert original["interval_empirical_coverage"] is None
