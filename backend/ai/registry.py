from django.conf import settings

from ai.base import BaseAIProvider


def get_ai_provider() -> BaseAIProvider:
    """Return the configured AI provider instance.

    Override AI_PROVIDER in settings to switch providers:
      - "openai"  → OpenAIProvider (requires OPENAI_API_KEY)
      - "stub"    → StubAIProvider (for tests, no network)
    """
    provider_name = getattr(settings, "AI_PROVIDER", "openai")

    # Imported here on purpose: only the chosen provider's SDK is loaded
    # (tests use the stub and never load the openai package).

    if provider_name == "stub":
        from ai.stub_provider import StubAIProvider
        return StubAIProvider()

    if provider_name == "openai":
        from ai.openai_provider import OpenAIProvider
        api_key = getattr(settings, "OPENAI_API_KEY", "")
        model = getattr(settings, "OPENAI_MODEL", "gpt-4o")
        return OpenAIProvider(api_key=api_key, model=model)

    raise ValueError(f"Unknown AI provider: '{provider_name}'. Valid options: 'openai', 'stub'.")
