import math

from django.conf import settings
from rest_framework.exceptions import ErrorDetail, Throttled
from rest_framework.throttling import UserRateThrottle

PERIOD_NAMES = {1: "second", 60: "minute", 3600: "hour", 86400: "day"}


class AiRateThrottle(UserRateThrottle):
    """One shared limit per user for all endpoints that call the AI provider.

    The rate is read from settings.AI_RATE_LIMIT on each request (not once at import,
    like DRF's DEFAULT_THROTTLE_RATES), so tests can change it with override_settings.
    None turns the limit off.
    """

    scope = "ai"

    def get_rate(self):
        return settings.AI_RATE_LIMIT


def _wait_text(wait: float | None) -> str:
    """Seconds to wait as words: "in 57 minutes", "in 2 hours"."""
    if wait is None:
        return "later"
    if wait < 60:
        return "in less than a minute"
    minutes = math.ceil(wait / 60)
    if minutes < 60:
        return f"in {minutes} minute{'s' if minutes != 1 else ''}"
    hours = math.ceil(minutes / 60)
    return f"in {hours} hour{'s' if hours != 1 else ''}"


def ai_limit_message(wait: float | None) -> str:
    """E.g. "You've reached the limit of 20 AI requests per hour. Try again in 57 minutes." """
    count, seconds = AiRateThrottle().parse_rate(settings.AI_RATE_LIMIT)
    period = PERIOD_NAMES.get(seconds, f"{seconds} seconds")
    requests = "request" if count == 1 else "requests"
    return f"You've reached the limit of {count} AI {requests} per {period}. Try again {_wait_text(wait)}."


class AiThrottleMixin:
    """For views that call the AI provider: the shared limit, with a readable message.

    Put it before APIView in the bases. The Retry-After header stays as DRF sets it.
    """

    throttle_classes = (AiRateThrottle,)

    def throttled(self, request, wait):
        exc = Throttled(wait)
        exc.detail = ErrorDetail(ai_limit_message(wait), code=exc.default_code)
        raise exc
