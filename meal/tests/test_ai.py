import io

from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase
from django.core.files.uploadedfile import SimpleUploadedFile

from account.models import Account
from ai.stub_provider import StubAIProvider
from meal.models import Meal
from meal.services import meal_analyze_photo, meal_update_ai_nutrition, meal_create


def _make_image():
    buf = io.BytesIO()
    Image.new("RGB", (10, 10), color=(100, 200, 50)).save(buf, format="JPEG")
    buf.seek(0)
    return buf.read()


class MealAnalyzePhotoServiceTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")

    def test_analyze_photo_sets_ai_fields(self):
        from datetime import datetime
        meal = meal_create(user=self.user, date=datetime.now())
        meal = meal_analyze_photo(meal=meal, photo_bytes=_make_image())

        meal.refresh_from_db()
        self.assertTrue(meal.is_ai_calculated)
        self.assertEqual(meal.ai_calories, StubAIProvider.STUB_CALORIES)
        self.assertEqual(meal.ai_proteins, StubAIProvider.STUB_PROTEINS)
        self.assertEqual(meal.ai_fats, StubAIProvider.STUB_FATS)
        self.assertEqual(meal.ai_carbohydrates, StubAIProvider.STUB_CARBOHYDRATES)
        self.assertEqual(meal.ai_explanation, StubAIProvider.STUB_EXPLANATION)

    def test_update_ai_nutrition(self):
        from datetime import datetime
        meal = meal_create(user=self.user, date=datetime.now())
        meal_analyze_photo(meal=meal, photo_bytes=_make_image())

        meal.refresh_from_db()
        meal = meal_update_ai_nutrition(meal=meal, calories=600.0, proteins=40.0)

        meal.refresh_from_db()
        self.assertEqual(meal.ai_calories, 600.0)
        self.assertEqual(meal.ai_proteins, 40.0)
        self.assertEqual(meal.ai_fats, StubAIProvider.STUB_FATS)

    def test_update_ai_nutrition_requires_is_ai_calculated(self):
        from datetime import datetime
        from rest_framework.exceptions import ValidationError
        meal = meal_create(user=self.user, date=datetime.now())
        with self.assertRaises(ValidationError):
            meal_update_ai_nutrition(meal=meal, calories=500.0)


class MealAnalyzePhotoViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)

    def _create_meal(self):
        from datetime import datetime
        return meal_create(user=self.user, date=datetime.now())

    def test_analyze_photo_endpoint(self):
        meal = self._create_meal()
        url = reverse("meal-analyze-photo", kwargs={"meal_id": meal.id})
        photo = SimpleUploadedFile("meal.jpg", _make_image(), content_type="image/jpeg")
        response = self.client.post(url, {"photo": photo}, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["is_ai_calculated"])
        self.assertEqual(response.data["ai_calories"], StubAIProvider.STUB_CALORIES)
        self.assertIsNotNone(response.data["ai_explanation"])

    def test_analyze_photo_other_users_meal_returns_404(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        from datetime import datetime
        other_meal = meal_create(user=other, date=datetime.now())
        url = reverse("meal-analyze-photo", kwargs={"meal_id": other_meal.id})
        photo = SimpleUploadedFile("meal.jpg", _make_image(), content_type="image/jpeg")
        response = self.client.post(url, {"photo": photo}, format="multipart")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_update_ai_nutrition_endpoint(self):
        meal = self._create_meal()
        meal_analyze_photo(meal=meal, photo_bytes=_make_image())

        url = reverse("meal-ai-nutrition", kwargs={"meal_id": meal.id})
        response = self.client.put(url, {"calories": 750.0, "explanation": "Updated explanation"})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["ai_calories"], 750.0)
        self.assertEqual(response.data["ai_explanation"], "Updated explanation")

    def test_update_ai_nutrition_non_ai_meal_returns_400(self):
        meal = self._create_meal()
        url = reverse("meal-ai-nutrition", kwargs={"meal_id": meal.id})
        response = self.client.put(url, {"calories": 500.0})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_unauthenticated_returns_401(self):
        self.client.force_authenticate(user=None)
        meal = self._create_meal()
        url = reverse("meal-analyze-photo", kwargs={"meal_id": meal.id})
        photo = SimpleUploadedFile("meal.jpg", _make_image(), content_type="image/jpeg")
        response = self.client.post(url, {"photo": photo}, format="multipart")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
