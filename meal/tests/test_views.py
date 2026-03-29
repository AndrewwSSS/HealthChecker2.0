from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
from dish.models import Dish, Product
from meal.models import Meal, MealDish, MealProduct


class MealViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com",
            password="password123",
        )
        self.client.force_authenticate(user=self.user)
        self.product = Product.objects.create(
            name="Chicken Breast",
            calories=165,
            proteins=31,
            fats=3,
            carbohydrates=0,
            owner=self.user,
        )
        self.dish = Dish.objects.create(
            name="Chicken Salad",
            calories=100,
            proteins=10,
            fats=4,
            carbohydrates=2,
            owner=self.user,
        )
        self.meal = Meal.objects.create(date=timezone.now(), user=self.user)

    def test_create_meal(self):
        url = reverse("meals-create")
        data = {"date": timezone.now().isoformat()}
        response = self.client.post(url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Meal.objects.count(), 2)

    def test_list_meals(self):
        url = reverse("meals-list")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("results", response.data)

    def test_add_product_to_meal(self):
        url = reverse("meal-add-product", kwargs={"meal_id": self.meal.id})
        data = {"product_id": self.product.id, "grams": 200}
        response = self.client.post(url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(self.meal.products.count(), 1)

    def test_update_product_in_meal(self):
        MealProduct.objects.create(meal=self.meal, product=self.product, grams=200)
        url = reverse(
            "meal-update-product",
            kwargs={"meal_id": self.meal.id, "product_id": self.product.id},
        )
        data = {"grams": 300}
        response = self.client.put(url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            MealProduct.objects.get(meal=self.meal, product=self.product).grams, 300
        )

    def test_remove_product_from_meal(self):
        MealProduct.objects.create(meal=self.meal, product=self.product, grams=200)
        url = reverse(
            "meal-remove-product",
            kwargs={"meal_id": self.meal.id, "product_id": self.product.id},
        )
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(self.meal.products.count(), 0)

    def test_add_dish_to_meal(self):
        url = reverse("meal-add-dish", kwargs={"meal_id": self.meal.id})
        data = {"dish_id": self.dish.id, "grams": 150}
        response = self.client.post(url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(self.meal.dishes.count(), 1)

    def test_update_dish_in_meal(self):
        MealDish.objects.create(meal=self.meal, dish=self.dish, grams=150)
        url = reverse(
            "meal-update-dish",
            kwargs={"meal_id": self.meal.id, "dish_id": self.dish.id},
        )
        data = {"grams": 300}
        response = self.client.put(url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            MealDish.objects.get(meal=self.meal, dish=self.dish).grams, 300
        )

    def test_remove_dish_from_meal(self):
        MealDish.objects.create(meal=self.meal, dish=self.dish, grams=150)
        url = reverse(
            "meal-remove-dish",
            kwargs={"meal_id": self.meal.id, "dish_id": self.dish.id},
        )
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(self.meal.dishes.count(), 0)

    def test_delete_meal(self):
        url = reverse("meal-delete", kwargs={"meal_id": self.meal.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(Meal.objects.count(), 0)
