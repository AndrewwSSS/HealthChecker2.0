from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
from dish.models import Dish, Product


class ProductViewTests(APITestCase):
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

    def test_create_product(self):
        url = reverse("product-list")
        data = {
            "name": "Steak",
            "calories": 250,
            "proteins": 25,
            "fats": 15,
            "carbohydrates": 1,
        }
        response = self.client.post(url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Product.objects.filter(owner=self.user).count(), 2)

    def test_list_products_includes_own_and_system(self):
        Product.objects.create(
            name="Average Oats",
            calories=389,
            proteins=17,
            fats=7,
            carbohydrates=66,
        )
        url = reverse("product-list")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 2)

    def test_update_own_product(self):
        url = reverse("product-detail", kwargs={"pk": self.product.id})
        data = {"name": "Updated Chicken"}
        response = self.client.put(url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.product.refresh_from_db()
        self.assertEqual(self.product.name, "Updated Chicken")

    def test_cannot_update_other_users_product(self):
        other_user = Account.objects.create_user(
            username="other", email="other@example.com", password="pass123"
        )
        other_product = Product.objects.create(
            name="Other Product",
            calories=100,
            proteins=10,
            fats=5,
            carbohydrates=10,
            owner=other_user,
            is_public=True,
        )
        url = reverse("product-detail", kwargs={"pk": other_product.id})
        response = self.client.put(url, {"name": "Hacked"})
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_delete_own_product(self):
        url = reverse("product-detail", kwargs={"pk": self.product.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(Product.objects.filter(owner=self.user).count(), 0)


class DishViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com",
            password="password123",
        )
        self.client.force_authenticate(user=self.user)
        self.dish = Dish.objects.create(
            name="Chicken Salad",
            calories=200,
            proteins=25,
            fats=8,
            carbohydrates=5,
            owner=self.user,
        )

    def test_create_dish(self):
        url = reverse("dish-list")
        data = {
            "name": "Caesar Salad",
            "calories": 300,
            "proteins": 20,
            "fats": 15,
            "carbohydrates": 10,
        }
        response = self.client.post(url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Dish.objects.filter(owner=self.user).count(), 2)

    def test_list_dishes(self):
        url = reverse("dish-list")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 1)
        self.assertEqual(response.data["results"][0]["name"], self.dish.name)

    def test_update_own_dish(self):
        url = reverse("dish-detail", kwargs={"pk": self.dish.id})
        data = {"name": "Updated Salad"}
        response = self.client.put(url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.dish.refresh_from_db()
        self.assertEqual(self.dish.name, "Updated Salad")

    def test_cannot_update_other_users_dish(self):
        other_user = Account.objects.create_user(
            username="other", email="other@example.com", password="pass123"
        )
        other_dish = Dish.objects.create(
            name="Other Dish",
            calories=150,
            proteins=12,
            fats=6,
            carbohydrates=8,
            owner=other_user,
            is_public=True,
        )
        url = reverse("dish-detail", kwargs={"pk": other_dish.id})
        response = self.client.put(url, {"name": "Hacked"})
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_delete_own_dish(self):
        url = reverse("dish-detail", kwargs={"pk": self.dish.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(Dish.objects.filter(owner=self.user).count(), 0)
