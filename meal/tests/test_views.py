from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
from dish.models import Dish, Product
from meal.models import Meal, MealDish, MealProduct, MealType, SavedMeal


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

    def test_create_meal_default_snack(self):
        url = reverse("meals-create")
        response = self.client.post(url, {"date": timezone.now().isoformat()})
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["meal_type"], "snack")

    def test_create_meal_with_type(self):
        url = reverse("meals-create")
        data = {"date": timezone.now().isoformat(), "meal_type": "breakfast"}
        response = self.client.post(url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["meal_type"], "breakfast")

    def test_create_duplicate_breakfast_returns_400(self):
        url = reverse("meals-create")
        data = {"date": timezone.now().isoformat(), "meal_type": "breakfast"}
        self.client.post(url, data)
        response = self.client.post(url, data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_multiple_snacks_allowed(self):
        url = reverse("meals-create")
        data = {"date": timezone.now().isoformat(), "meal_type": "snack"}
        self.client.post(url, data)
        response = self.client.post(url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_list_meals(self):
        url = reverse("meals-list")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("results", response.data)

    def test_add_product_to_meal(self):
        url = reverse("meal-add-product", kwargs={"meal_id": self.meal.id})
        response = self.client.post(url, {"product_id": self.product.id, "grams": 200})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(self.meal.products.count(), 1)

    def test_update_product_in_meal(self):
        MealProduct.objects.create(meal=self.meal, product=self.product, grams=200)
        url = reverse(
            "meal-update-product",
            kwargs={"meal_id": self.meal.id, "product_id": self.product.id},
        )
        response = self.client.put(url, {"grams": 300})
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_remove_product_from_meal(self):
        MealProduct.objects.create(meal=self.meal, product=self.product, grams=200)
        url = reverse(
            "meal-remove-product",
            kwargs={"meal_id": self.meal.id, "product_id": self.product.id},
        )
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

    def test_add_dish_to_meal(self):
        url = reverse("meal-add-dish", kwargs={"meal_id": self.meal.id})
        response = self.client.post(url, {"dish_id": self.dish.id, "grams": 150})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(self.meal.dishes.count(), 1)

    def test_update_dish_in_meal(self):
        MealDish.objects.create(meal=self.meal, dish=self.dish, grams=150)
        url = reverse(
            "meal-update-dish",
            kwargs={"meal_id": self.meal.id, "dish_id": self.dish.id},
        )
        response = self.client.put(url, {"grams": 300})
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_remove_dish_from_meal(self):
        MealDish.objects.create(meal=self.meal, dish=self.dish, grams=150)
        url = reverse(
            "meal-remove-dish",
            kwargs={"meal_id": self.meal.id, "dish_id": self.dish.id},
        )
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

    def test_delete_meal(self):
        url = reverse("meal-delete", kwargs={"meal_id": self.meal.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)


class SavedMealViewTests(APITestCase):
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
        MealProduct.objects.create(meal=self.meal, product=self.product, grams=200)
        MealDish.objects.create(meal=self.meal, dish=self.dish, grams=150)

    def test_save_meal(self):
        url = reverse("saved-meals-list-create")
        response = self.client.post(url, {"meal_id": self.meal.id, "name": "My Template"})
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["name"], "My Template")
        self.assertEqual(len(response.data["products"]), 1)
        self.assertEqual(len(response.data["dishes"]), 1)
        self.assertEqual(SavedMeal.objects.count(), 1)

    def test_list_saved_meals(self):
        SavedMeal.objects.create(user=self.user, name="Template A")
        url = reverse("saved-meals-list-create")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 1)

    def test_delete_saved_meal(self):
        saved_meal = SavedMeal.objects.create(user=self.user, name="Template A")
        url = reverse("saved-meal-detail", kwargs={"saved_meal_id": saved_meal.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(SavedMeal.objects.count(), 0)

    def test_load_saved_meal(self):
        saved = SavedMeal.objects.create(user=self.user, name="Template A")
        from meal.models import SavedMealProduct, SavedMealDish
        SavedMealProduct.objects.create(saved_meal=saved, product=self.product, grams=200)
        SavedMealDish.objects.create(saved_meal=saved, dish=self.dish, grams=150)

        url = reverse("saved-meal-load", kwargs={"saved_meal_id": saved.id})
        data = {"date": timezone.now().isoformat(), "meal_type": "lunch"}
        response = self.client.post(url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Meal.objects.filter(meal_type="lunch").count(), 1)
        new_meal = Meal.objects.get(meal_type="lunch")
        self.assertEqual(new_meal.products.count(), 1)
        self.assertEqual(new_meal.dishes.count(), 1)

    def test_cannot_save_other_users_meal(self):
        other_user = Account.objects.create_user(
            username="other", email="other@example.com", password="pass"
        )
        other_meal = Meal.objects.create(date=timezone.now(), user=other_user)
        url = reverse("saved-meals-list-create")
        response = self.client.post(url, {"meal_id": other_meal.id, "name": "Stolen"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
