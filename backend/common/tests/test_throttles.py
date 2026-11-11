import io
from datetime import datetime

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, override_settings
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
from common.throttles import ai_limit_message
from dish.models import Dish
from meal.services import meal_create

NUTRITION = {"calories": 100, "proteins": 5, "fats": 3, "carbohydrates": 10}


def _photo():
    buf = io.BytesIO()
    Image.new("RGB", (10, 10)).save(buf, format="JPEG")
    return SimpleUploadedFile("meal.jpg", buf.getvalue(), content_type="image/jpeg")


@override_settings(AI_RATE_LIMIT="2/hour")
class AiRateThrottleTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)
        dish = Dish.objects.create(name="Soup", owner=self.user, **NUTRITION)
        meal = meal_create(user=self.user, date=datetime.now())
        self.dish_url = reverse("dish-suggest-nutrition", kwargs={"dish_id": dish.id})
        self.meal_url = reverse("meal-analyze-photo", kwargs={"meal_id": meal.id})

    def test_dish_suggestion_is_limited(self):
        for _ in range(2):
            self.assertEqual(self.client.post(self.dish_url).status_code, status.HTTP_200_OK)

        response = self.client.post(self.dish_url)

        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertIn("Retry-After", response.headers)

    def test_limit_message_is_readable(self):
        for _ in range(2):
            self.client.post(self.dish_url)

        detail = self.client.post(self.dish_url).data["detail"]

        # Both requests were just now, so the next one is allowed in about an hour.
        self.assertEqual(detail, "You've reached the limit of 2 AI requests per hour. Try again in 1 hour.")

    def test_both_ai_endpoints_share_one_limit(self):
        self.client.post(self.dish_url)
        self.client.post(self.meal_url, {"photo": _photo()}, format="multipart")

        response = self.client.post(self.meal_url, {"photo": _photo()}, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_limit_is_per_user(self):
        for _ in range(2):
            self.client.post(self.dish_url)
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        dish = Dish.objects.create(name="Salad", owner=other, **NUTRITION)
        self.client.force_authenticate(user=other)

        response = self.client.post(reverse("dish-suggest-nutrition", kwargs={"dish_id": dish.id}))

        self.assertEqual(response.status_code, status.HTTP_200_OK)


class AiLimitMessageTests(SimpleTestCase):
    @override_settings(AI_RATE_LIMIT="20/hour")
    def test_wait_in_words(self):
        start = "You've reached the limit of 20 AI requests per hour. Try again"
        cases = {
            30: "in less than a minute",
            60: "in 1 minute",
            61: "in 2 minutes",
            3412: "in 57 minutes",
            3600: "in 1 hour",
            7200: "in 2 hours",
            None: "later",
        }
        for wait, words in cases.items():
            with self.subTest(wait=wait):
                self.assertEqual(ai_limit_message(wait), f"{start} {words}.")

    @override_settings(AI_RATE_LIMIT="1/day")
    def test_one_request_per_day(self):
        self.assertEqual(
            ai_limit_message(90000),
            "You've reached the limit of 1 AI request per day. Try again in 25 hours.",
        )


@override_settings(SIGNUP_RATE_LIMIT="2/hour")
class SignUpRateThrottleTests(APITestCase):
    url = reverse("user-create")

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        Account.objects.create_user(username="taken", email="taken@example.com", password="Pass-12345")

    def _sign_up(self, n, ip="10.0.0.1"):
        data = {"username": f"new{n}", "email": f"new{n}@example.com", "password": "Strong-pass-123"}
        return self.client.post(self.url, data, REMOTE_ADDR=ip)

    def test_limit_with_a_readable_message(self):
        for n in range(2):
            self.assertEqual(self._sign_up(n).status_code, status.HTTP_200_OK)

        response = self._sign_up(3)

        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertEqual(
            response.data["detail"], "Too many sign-up attempts from your network. Try again in 1 hour."
        )
        self.assertIn("Retry-After", response.headers)

    def test_failed_attempts_count_too(self):
        # Checking whether an email is registered is a failed sign-up.
        probe = {"username": "x", "email": "taken@example.com", "password": "Strong-pass-123"}
        for _ in range(2):
            self.client.post(self.url, probe, REMOTE_ADDR="10.0.0.1")

        self.assertEqual(self._sign_up(1).status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_limit_is_per_ip_address(self):
        for n in range(2):
            self._sign_up(n)

        self.assertEqual(self._sign_up(3, ip="10.0.0.2").status_code, status.HTTP_200_OK)

    def test_logged_in_requests_are_limited_too(self):
        self.client.force_authenticate(Account.objects.get(username="taken"))
        for n in range(2):
            self._sign_up(n)

        self.assertEqual(self._sign_up(3).status_code, status.HTTP_429_TOO_MANY_REQUESTS)
