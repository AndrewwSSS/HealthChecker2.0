import math

from django.conf import settings
from rest_framework.exceptions import ErrorDetail, Throttled
from rest_framework.throttling import SimpleRateThrottle, UserRateThrottle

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
        raise _throttled(wait, ai_limit_message(wait))


def _throttled(wait: float | None, message: str) -> Throttled:
    """DRF's 429 (with its Retry-After header) carrying our own message."""
    exc = Throttled(wait)
    exc.detail = ErrorDetail(message, code=exc.default_code)
    return exc


class SignUpRateThrottle(SimpleRateThrottle):
    """Sign-up attempts per IP address, so checking which usernames and emails
    exist (the sign-up errors say so) is slow. Counted for every request, logged
    in or not. The rate is read on each request; None turns it off.

    Behind a proxy, set NUM_PROXIES in REST_FRAMEWORK so the real client IP is used.
    """

    scope = "signup"

    def get_rate(self):
        return settings.SIGNUP_RATE_LIMIT

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class SignUpThrottleMixin:
    """For the sign-up view: the per-IP limit, with a readable message."""

    throttle_classes = (SignUpRateThrottle,)

    def throttled(self, request, wait):
        raise _throttled(wait, f"Too many sign-up attempts from your network. Try again {_wait_text(wait)}.")
