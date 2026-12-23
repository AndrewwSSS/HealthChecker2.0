from django.conf import settings
from django.test.runner import DiscoverRunner
from django.test.utils import override_settings


class TestRunner(DiscoverRunner):
    """Runs every test with the stub AI provider and no API key,
    so no test can call a paid AI API, whatever .env says.
    Uploaded files stay in memory, so tests don't need MinIO and leave nothing in it.
    The AI and sign-up rate limits are off, so tests don't share one request counter;
    common/tests/test_throttles.py turns them on."""

    def setup_test_environment(self, **kwargs):
        super().setup_test_environment(**kwargs)
        self._test_settings = override_settings(
            AI_PROVIDER="stub",
            OPENAI_API_KEY="",
            AI_RATE_LIMIT=None,
            SIGNUP_RATE_LIMIT=None,
            STORAGES={
                **settings.STORAGES,
                "default": {"BACKEND": "django.core.files.storage.InMemoryStorage"},
            },
        )
        self._test_settings.enable()

    def teardown_test_environment(self, **kwargs):
        self._test_settings.disable()
        super().teardown_test_environment(**kwargs)
