import io
from datetime import datetime

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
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
