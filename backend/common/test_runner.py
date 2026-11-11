from django.test.runner import DiscoverRunner
from django.test.utils import override_settings


class TestRunner(DiscoverRunner):
    """Runs every test with the stub AI provider and no API key,
    so no test can call a paid AI API, whatever .env says."""

    def setup_test_environment(self, **kwargs):
        super().setup_test_environment(**kwargs)
        self._ai_settings = override_settings(AI_PROVIDER="stub", OPENAI_API_KEY="")
        self._ai_settings.enable()

    def teardown_test_environment(self, **kwargs):
        self._ai_settings.disable()
        super().teardown_test_environment(**kwargs)
