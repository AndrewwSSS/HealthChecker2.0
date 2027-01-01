from django.core.exceptions import ImproperlyConfigured

MIN_SECRET_KEY_LENGTH = 50
DEFAULT_STORAGE_KEY = "minioadmin"


def refuse_weak_secrets(secret_key: str | None, storage_access_key: str, storage_secret_key: str) -> None:
    """Raise ImproperlyConfigured when a secret is missing, too short or a public default.

    The message names the environment variables, never their values.
    """
    problems = []
    if len((secret_key or "").strip()) < MIN_SECRET_KEY_LENGTH:
        problems.append(f"DJANGO_SECRET_KEY must have at least {MIN_SECRET_KEY_LENGTH} characters")
    for name, value in (
        ("MINIO_ACCESS_KEY", storage_access_key),
        ("MINIO_SECRET_KEY", storage_secret_key),
    ):
        if value.strip() in ("", DEFAULT_STORAGE_KEY):
            problems.append(f"{name} must be set to your own value, not the default")

    if problems:
        raise ImproperlyConfigured(
            "Weak secrets: " + "; ".join(problems)
            + ". On your own computer, set DJANGO_DEBUG=true to allow them."
        )
