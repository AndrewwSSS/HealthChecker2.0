from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from account.models import Account
from dish.models import Dish


class DishViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com",
            password="password123"
        )
        self.client.force_authenticate(user=self.user)
        self.dish = Dish.objects.create(
            name="Chicken Breast",
            calories=165,
            proteins=31,
            fats=3,
            carbohydrates=0,
            created_by=self.user
        )

    def test_create_dish(self):
        url = reverse("dish-create")
        data = {
            "name": "Steak",
            "calories": 250,
            "proteins": 25,
            "fats": 15,
            "carbohydrates": 1
        }
        response = self.client.post(url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Dish.objects.count(), 2)

    def test_list_dishes(self):
        url = reverse("dish-list")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # response should contain the dish created in setUp
        self.assertEqual(len(response.data["results"]), 1)
        self.assertEqual(response.data["results"][0]["name"], self.dish.name)

    def test_update_dish(self):
        url = reverse("dish-update", kwargs={"dish_id": self.dish.id})
        data = {"name": "Updated Chicken"}
        response = self.client.put(url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.dish.refresh_from_db()
        self.assertEqual(self.dish.name, "Updated Chicken")

    def test_delete_dish(self):
        url = reverse("dish-delete", kwargs={"dish_id": self.dish.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(Dish.objects.count(), 0)
