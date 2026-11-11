from django.conf import settings
from rest_framework.throttling import UserRateThrottle


class AiRateThrottle(UserRateThrottle):
    """One shared limit per user for all endpoints that call the AI provider.

    The rate is read from settings.AI_RATE_LIMIT on each request (not once at import,
    like DRF's DEFAULT_THROTTLE_RATES), so tests can change it with override_settings.
    None turns the limit off.
    """

    scope = "ai"

    def get_rate(self):
        return settings.AI_RATE_LIMIT
