from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
from ai.stub_provider import StubAIProvider
from dish.models import Dish, Product


class DishSuggestNutritionViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)

    def test_suggest_nutrition_for_own_dish(self):
        dish = Dish.objects.create(
            name="Chicken Stir Fry",
            description="A healthy stir fry",
            receipt="Fry chicken with vegetables",
            calories=200,
            proteins=25,
            fats=8,
            carbohydrates=10,
            owner=self.user,
        )
        url = reverse("dish-suggest-nutrition", kwargs={"dish_id": dish.id})
        response = self.client.post(url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["calories"], StubAIProvider.STUB_CALORIES)
        self.assertEqual(response.data["proteins"], StubAIProvider.STUB_PROTEINS)
        self.assertEqual(response.data["fats"], StubAIProvider.STUB_FATS)
        self.assertEqual(response.data["carbohydrates"], StubAIProvider.STUB_CARBOHYDRATES)
        self.assertIn("explanation", response.data)

    def test_suggest_nutrition_includes_product_names(self):
        product = Product.objects.create(
            name="Chicken Breast", calories=165, proteins=31, fats=3, carbohydrates=0
        )
        dish = Dish.objects.create(
            name="Grilled Chicken",
            calories=165,
            proteins=31,
            fats=3,
            carbohydrates=0,
            owner=self.user,
        )
        dish.products.add(product)

        url = reverse("dish-suggest-nutrition", kwargs={"dish_id": dish.id})
        response = self.client.post(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_suggest_nutrition_for_system_dish(self):
        dish = Dish.objects.create(
            name="System Dish",
            calories=300,
            proteins=20,
            fats=10,
            carbohydrates=30,
        )
        url = reverse("dish-suggest-nutrition", kwargs={"dish_id": dish.id})
        response = self.client.post(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_suggest_nutrition_for_public_dish(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        dish = Dish.objects.create(
            name="Public Dish",
            calories=200,
            proteins=15,
            fats=5,
            carbohydrates=20,
            owner=other,
            is_public=True,
        )
        url = reverse("dish-suggest-nutrition", kwargs={"dish_id": dish.id})
        response = self.client.post(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_suggest_nutrition_private_other_users_dish_returns_404(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        dish = Dish.objects.create(
            name="Private Dish",
            calories=200,
            proteins=15,
            fats=5,
            carbohydrates=20,
            owner=other,
            is_public=False,
        )
        url = reverse("dish-suggest-nutrition", kwargs={"dish_id": dish.id})
        response = self.client.post(url)
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_unauthenticated_returns_401(self):
        self.client.force_authenticate(user=None)
        dish = Dish.objects.create(
            name="Some Dish", calories=100, proteins=10, fats=5, carbohydrates=10, owner=self.user
        )
        url = reverse("dish-suggest-nutrition", kwargs={"dish_id": dish.id})
        response = self.client.post(url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
