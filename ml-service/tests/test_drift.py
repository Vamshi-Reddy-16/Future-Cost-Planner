from scripts.check_drift import psi


def test_drift_detector_flags_controlled_shift():
    reference = [100, 101, 99, 102, 100, 98, 101, 100]
    shifted = [140, 141, 139, 142, 140, 138, 141, 140]
    assert psi(reference, shifted) >= 0.2


def test_drift_detector_is_stable_for_identical_series():
    values = [100, 101, 99, 102, 100, 98, 101, 100]
    assert psi(values, values) == 0.0
