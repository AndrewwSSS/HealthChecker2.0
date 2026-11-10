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

    def _create_meal(self):
        from datetime import datetime
        return meal_create(user=self.user, date=datetime.now())

    def test_analyze_photo_returns_suggestion(self):
        suggestion = meal_analyze_photo(photo_bytes=_make_image())

        self.assertEqual(suggestion.calories, StubAIProvider.STUB_CALORIES)
        self.assertEqual(suggestion.proteins, StubAIProvider.STUB_PROTEINS)
        self.assertEqual(suggestion.fats, StubAIProvider.STUB_FATS)
        self.assertEqual(suggestion.carbohydrates, StubAIProvider.STUB_CARBOHYDRATES)
        self.assertEqual(suggestion.explanation, StubAIProvider.STUB_EXPLANATION)

    def test_update_ai_nutrition_saves_values_and_marks_meal(self):
        meal = self._create_meal()
        meal_update_ai_nutrition(meal=meal, calories=600.0, proteins=40.0, explanation="Rice and chicken")

        meal.refresh_from_db()
        self.assertTrue(meal.is_ai_calculated)
        self.assertEqual(meal.ai_calories, 600.0)
        self.assertEqual(meal.ai_proteins, 40.0)
        self.assertEqual(meal.ai_explanation, "Rice and chicken")

    def test_update_ai_nutrition_changes_only_given_values(self):
        meal = self._create_meal()
        meal_update_ai_nutrition(meal=meal, calories=600.0, fats=20.0)
        meal_update_ai_nutrition(meal=meal, calories=550.0)

        meal.refresh_from_db()
        self.assertEqual(meal.ai_calories, 550.0)
        self.assertEqual(meal.ai_fats, 20.0)


class MealAnalyzePhotoViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)

    def _create_meal(self, user=None):
        from datetime import datetime
        return meal_create(user=user or self.user, date=datetime.now())

    def _post_photo(self, meal, content=None, name="meal.jpg"):
        url = reverse("meal-analyze-photo", kwargs={"meal_id": meal.id})
        photo = SimpleUploadedFile(name, content if content is not None else _make_image(), content_type="image/jpeg")
        return self.client.post(url, {"photo": photo}, format="multipart")

    def test_analyze_photo_returns_suggestion_and_saves_nothing(self):
        meal = self._create_meal()
        response = self._post_photo(meal)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["calories"], StubAIProvider.STUB_CALORIES)
        self.assertEqual(response.data["explanation"], StubAIProvider.STUB_EXPLANATION)
        meal.refresh_from_db()
        self.assertFalse(meal.is_ai_calculated)
        self.assertIsNone(meal.ai_calories)

    def test_analyze_photo_other_users_meal_returns_404(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        response = self._post_photo(self._create_meal(user=other))
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_analyze_photo_rejects_non_image(self):
        response = self._post_photo(self._create_meal(), content=b"not an image", name="meal.txt")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("photo", response.data)

    def test_analyze_photo_rejects_too_big_photo(self):
        from unittest import mock
        from meal.views import MealAnalyzePhotoApi
        with mock.patch.object(MealAnalyzePhotoApi, "MAX_PHOTO_BYTES", 100):
            response = self._post_photo(self._create_meal())
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("10 MB", str(response.data["photo"]))

    def test_apply_ai_nutrition_endpoint(self):
        meal = self._create_meal()
        url = reverse("meal-ai-nutrition", kwargs={"meal_id": meal.id})
        response = self.client.put(url, {"calories": 750.0, "proteins": 30, "explanation": "Pasta"})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["is_ai_calculated"])
        self.assertEqual(response.data["ai_calories"], 750.0)
        self.assertEqual(response.data["ai_explanation"], "Pasta")

    def test_apply_ai_nutrition_rejects_negative_values(self):
        meal = self._create_meal()
        url = reverse("meal-ai-nutrition", kwargs={"meal_id": meal.id})
        response = self.client.put(url, {"calories": -5})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_apply_ai_nutrition_other_users_meal_returns_404(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        meal = self._create_meal(user=other)
        url = reverse("meal-ai-nutrition", kwargs={"meal_id": meal.id})
        response = self.client.put(url, {"calories": 500.0})
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        meal.refresh_from_db()
        self.assertIsNone(meal.ai_calories)

    def test_unauthenticated_returns_401(self):
        self.client.force_authenticate(user=None)
        response = self._post_photo(self._create_meal())
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
