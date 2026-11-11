from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
from dish.models import Dish, Product


class ProductFilterTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser", email="test@example.com", password="pass"
        )
        self.client.force_authenticate(user=self.user)
        self.chicken = Product.objects.create(
            name="Chicken Breast", calories=165, proteins=31, fats=3, carbohydrates=0, owner=self.user
        )
        self.rice = Product.objects.create(
            name="White Rice", calories=130, proteins=3, fats=0, carbohydrates=28, owner=self.user
        )
        self.system = Product.objects.create(
            name="Average Apple", calories=52, proteins=0, fats=0, carbohydrates=14
        )

    def test_search_by_name(self):
        url = reverse("product-list")
        response = self.client.get(url, {"search": "chicken"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        names = [r["name"] for r in response.data["results"]]
        self.assertIn("Chicken Breast", names)
        self.assertNotIn("White Rice", names)

    def test_filter_calories_min(self):
        url = reverse("product-list")
        response = self.client.get(url, {"calories_min": 140})
        names = [r["name"] for r in response.data["results"]]
        self.assertIn("Chicken Breast", names)
        self.assertNotIn("Average Apple", names)

    def test_filter_calories_max(self):
        url = reverse("product-list")
        response = self.client.get(url, {"calories_max": 100})
        names = [r["name"] for r in response.data["results"]]
        self.assertIn("Average Apple", names)
        self.assertNotIn("Chicken Breast", names)

    def test_filter_is_system_true(self):
        url = reverse("product-list")
        response = self.client.get(url, {"is_system": "true"})
        names = [r["name"] for r in response.data["results"]]
        self.assertIn("Average Apple", names)
        self.assertNotIn("Chicken Breast", names)

    def test_filter_is_system_false(self):
        url = reverse("product-list")
        response = self.client.get(url, {"is_system": "false"})
        names = [r["name"] for r in response.data["results"]]
        self.assertNotIn("Average Apple", names)
        self.assertIn("Chicken Breast", names)

    def test_no_filter_returns_all_accessible(self):
        url = reverse("product-list")
        response = self.client.get(url)
        self.assertEqual(len(response.data["results"]), 3)


    def test_no_is_system_returns_own_and_system(self):
        response = self.client.get(reverse("product-list"))
        names = [r["name"] for r in response.data["results"]]
        self.assertIn("Average Apple", names)
        self.assertIn("Chicken Breast", names)

    def test_bad_values_return_400(self):
        for params in ({"calories_min": "abc"}, {"calories_max": "1.5"}, {"is_system": "maybe"}):
            with self.subTest(params=params):
                response = self.client.get(reverse("product-list"), params)
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn(next(iter(params)), response.data)


class DishFilterTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser", email="test@example.com", password="pass"
        )
        self.client.force_authenticate(user=self.user)
        self.salad = Dish.objects.create(
            name="Chicken Salad", calories=200, proteins=20, fats=8, carbohydrates=5, owner=self.user
        )
        self.soup = Dish.objects.create(
            name="Tomato Soup", calories=80, proteins=2, fats=1, carbohydrates=15, owner=self.user
        )
        self.system_dish = Dish.objects.create(
            name="Average Stir Fry", calories=150, proteins=10, fats=5, carbohydrates=20
        )

    def test_search_by_name(self):
        url = reverse("dish-list")
        response = self.client.get(url, {"search": "salad"})
        names = [r["name"] for r in response.data["results"]]
        self.assertIn("Chicken Salad", names)
        self.assertNotIn("Tomato Soup", names)

    def test_filter_calories_range(self):
        url = reverse("dish-list")
        response = self.client.get(url, {"calories_min": 100, "calories_max": 180})
        names = [r["name"] for r in response.data["results"]]
        self.assertIn("Average Stir Fry", names)
        self.assertNotIn("Tomato Soup", names)
        self.assertNotIn("Chicken Salad", names)

    def test_filter_is_system(self):
        url = reverse("dish-list")
        response = self.client.get(url, {"is_system": "true"})
        names = [r["name"] for r in response.data["results"]]
        self.assertEqual(names, ["Average Stir Fry"])


    def test_no_is_system_returns_own_and_system(self):
        response = self.client.get(reverse("dish-list"))
        names = [r["name"] for r in response.data["results"]]
        self.assertIn("Average Stir Fry", names)
        self.assertIn("Chicken Salad", names)

    def test_bad_values_return_400(self):
        for params in ({"calories_min": "abc"}, {"calories_max": "1.5"}, {"is_system": "maybe"}):
            with self.subTest(params=params):
                response = self.client.get(reverse("dish-list"), params)
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn(next(iter(params)), response.data)

class MealFilterTests(APITestCase):
    def setUp(self):
        from django.utils import timezone
        from meal.models import Meal
        self.user = Account.objects.create_user(
            username="testuser", email="test@example.com", password="pass"
        )
        self.client.force_authenticate(user=self.user)
        self.meal_today = Meal.objects.create(
            date=timezone.now(), user=self.user, meal_type="breakfast"
        )
        import datetime
        yesterday = timezone.now() - datetime.timedelta(days=1)
        self.meal_yesterday = Meal.objects.create(
            date=yesterday, user=self.user, meal_type="lunch"
        )

    def test_filter_by_meal_type(self):
        url = reverse("meals-list")
        response = self.client.get(url, {"meal_type": "breakfast"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        for meal in response.data["results"]:
            self.assertEqual(meal["meal_type"], "breakfast")

    def test_filter_by_date_range(self):
        import datetime
        from django.utils import timezone
        url = reverse("meals-list")
        today = timezone.now().date()
        yesterday = today - datetime.timedelta(days=1)
        response = self.client.get(url, {"date_from": yesterday.isoformat(), "date_to": yesterday.isoformat()})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 1)
        self.assertEqual(response.data["results"][0]["meal_type"], "lunch")

    def test_default_returns_current_month(self):
        url = reverse("meals-list")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(response.data["results"]), 1)
