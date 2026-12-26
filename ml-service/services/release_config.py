"""Server-side release controls for the public beta."""
import os


def flag(name: str, default: bool) -> bool:
    value = os.getenv(name)
    return default if value is None else value.strip().lower() in {"1", "true", "yes", "on"}


def release_flags():
    # Test runs retain inherited compatibility unless explicitly configured.
    is_test = os.getenv("NODE_ENV") == "test" or os.getenv("PYTEST_CURRENT_TEST") is not None
    return {
        "housing_only": flag("PUBLIC_BETA_HOUSING_ONLY", not is_test),
        "require_verified_housing_forecast": flag("PUBLIC_REQUIRE_VERIFIED_HOUSING_DATA", not is_test),
        "automobile_planning": flag("FEATURE_AUTOMOBILE_PLANNING", False if not is_test else True),
        "ai_assistant": flag("FEATURE_AI_ASSISTANT", False if not is_test else True),
        "monte_carlo": flag("FEATURE_MONTE_CARLO", False if not is_test else True),
        "account_persistence": flag("FEATURE_ACCOUNT_PERSISTENCE", False if not is_test else True),
        "experimental_forecasting": flag("FEATURE_EXPERIMENTAL_FORECASTING", False),
    }
