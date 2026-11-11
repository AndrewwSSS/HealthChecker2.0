from django.conf import settings
from django.test import SimpleTestCase

from ai.registry import get_ai_provider
from ai.stub_provider import StubAIProvider


class TestRunnerUsesStubProviderTests(SimpleTestCase):
    """Guard: if this fails, tests could be calling a paid AI API."""

    def test_tests_use_the_stub_provider(self):
        self.assertEqual(settings.AI_PROVIDER, "stub")
        self.assertIsInstance(get_ai_provider(), StubAIProvider)

    def test_no_api_key_during_tests(self):
        self.assertEqual(settings.OPENAI_API_KEY, "")
