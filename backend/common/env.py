"""Small helpers for reading settings from environment variables (.env)."""
import os

TRUE_VALUES = {"1", "true", "yes", "on"}


def env_bool(name: str, default: bool = False) -> bool:
    """True only for 1/true/yes/on (any case). Anything else, including typos, is False."""
    value = os.getenv(name)
    if value is None or value.strip() == "":
        return default
    return value.strip().lower() in TRUE_VALUES


def env_list(name: str, default: str = "") -> list[str]:
    """Comma-separated value as a list, without spaces or empty items."""
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]
