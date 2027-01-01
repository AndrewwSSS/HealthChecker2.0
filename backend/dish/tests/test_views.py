from django.db import connection
from django.test.utils import CaptureQueriesContext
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


class DishIngredientAccessTests(APITestCase):
    """Ingredients must be products the user may see, so others' private products stay hidden."""

    def setUp(self):
        self.victim = Account.objects.create_user(username="victim", email="v@example.com", password="Pass-12345")
        self.attacker = Account.objects.create_user(username="attacker", email="a@example.com", password="Pass-12345")
        self.private = Product.objects.create(
            name="Secret recipe base", calories=100, proteins=1, fats=1, carbohydrates=1, owner=self.victim
        )
        self.public = Product.objects.create(
            name="Shared rice", calories=130, proteins=3, fats=0, carbohydrates=28, owner=self.victim, is_public=True
        )
        self.system = Product.objects.create(name="Water", calories=0, proteins=0, fats=0, carbohydrates=0)
        self.own = Product.objects.create(
            name="My oats", calories=380, proteins=13, fats=7, carbohydrates=60, owner=self.attacker
        )
        self.client.force_authenticate(user=self.attacker)

    def create(self, product_ids):
        return self.client.post(
            reverse("dish-list"),
            {"name": "Bowl", "calories": 100, "proteins": 5, "fats": 2, "carbohydrates": 15, "product_ids": product_ids},
            format="json",
        )

    def test_private_product_of_another_user_is_rejected(self):
        response = self.create([self.own.id, self.private.id])
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("product_ids", response.data)
        self.assertFalse(Dish.objects.filter(owner=self.attacker).exists())

    def test_unknown_product_gives_400_not_500(self):
        response = self.create([999999])
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("product_ids", response.data)

    def test_own_public_and_system_products_are_allowed(self):
        response = self.create([self.own.id, self.public.id, self.system.id, self.own.id])
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        names = sorted(p["name"] for p in response.data["products"])
        self.assertEqual(names, ["My oats", "Shared rice", "Water"])

    def test_update_cannot_add_private_product_of_another_user(self):
        dish = Dish.objects.create(name="Bowl", calories=100, proteins=5, fats=2, carbohydrates=15, owner=self.attacker)
        response = self.client.put(
            reverse("dish-detail", kwargs={"pk": dish.id}), {"product_ids": [self.private.id]}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(dish.products.exists())


class DishIngredientListTests(APITestCase):
    NUTRITION = {"calories": 100, "proteins": 5, "fats": 3, "carbohydrates": 12}

    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@example.com", password="password123")
        self.client.force_authenticate(user=self.user)
        self.products = [Product.objects.create(name=name, owner=self.user, **self.NUTRITION) for name in ("Oats", "Milk")]

    def _dish(self, name, products=()) -> Dish:
        dish = Dish.objects.create(name=name, owner=self.user, **self.NUTRITION)
        dish.products.set(products)
        return dish

    def _list_query_count(self) -> int:
        with CaptureQueriesContext(connection) as queries:
            self.client.get(reverse("dish-list"))
        return len(queries)

    def test_list_needs_the_same_number_of_queries_for_1_and_20_dishes(self):
        self._dish("Dish 0", self.products)
        one_dish = self._list_query_count()
        for i in range(1, 20):
            self._dish(f"Dish {i}", self.products)

        self.assertEqual(self._list_query_count(), one_dish)

    def test_list_shows_the_ingredients_of_each_dish(self):
        oats, milk = self.products
        self._dish("Porridge", [oats, milk])
        self._dish("Water")

        results = self.client.get(reverse("dish-list")).data["results"]

        ingredients = {dish["name"]: dish["products"] for dish in results}
        self.assertCountEqual(
            ingredients["Porridge"], [{"id": oats.id, "name": "Oats"}, {"id": milk.id, "name": "Milk"}]
        )
        self.assertEqual(ingredients["Water"], [])

    def test_update_returns_the_new_ingredients(self):
        oats, milk = self.products
        dish = self._dish("Porridge", [oats])

        response = self.client.put(
            reverse("dish-detail", kwargs={"pk": dish.id}), {"product_ids": [milk.id]}, format="json"
        )

        self.assertEqual(response.data["products"], [{"id": milk.id, "name": "Milk"}])


class DuplicateNameTests(APITestCase):
    """A taken name is a 400 with a field error, not a database error (500)."""

    NUTRITION = {"calories": 100, "proteins": 5, "fats": 3, "carbohydrates": 10}

    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)

    def test_create_product_with_taken_name(self):
        Product.objects.create(name="Oats", owner=self.user, **self.NUTRITION)

        response = self.client.post(reverse("product-list"), {"name": "Oats", **self.NUTRITION})

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("name", response.data)

    def test_rename_product_to_taken_name(self):
        Product.objects.create(name="Oats", owner=self.user, **self.NUTRITION)
        rice = Product.objects.create(name="Rice", owner=self.user, **self.NUTRITION)

        response = self.client.put(reverse("product-detail", args=[rice.id]), {"name": "Oats"})

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("name", response.data)

    def test_same_name_as_another_users_product_is_allowed(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        Product.objects.create(name="Oats", owner=other, **self.NUTRITION)

        response = self.client.post(reverse("product-list"), {"name": "Oats", **self.NUTRITION})

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_create_dish_with_taken_name(self):
        Dish.objects.create(name="Soup", owner=self.user, **self.NUTRITION)

        response = self.client.post(reverse("dish-list"), {"name": "Soup", **self.NUTRITION})

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("name", response.data)

    def test_rename_dish_to_taken_name(self):
        Dish.objects.create(name="Soup", owner=self.user, **self.NUTRITION)
        salad = Dish.objects.create(name="Salad", owner=self.user, **self.NUTRITION)

        response = self.client.put(reverse("dish-detail", args=[salad.id]), {"name": "Soup"})

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("name", response.data)


class NegativeNutritionTests(APITestCase):
    NUTRITION = {"calories": 100, "proteins": 5, "fats": 3, "carbohydrates": 10}

    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)

    def test_negative_values_are_rejected(self):
        for url_name in ("product-list", "dish-list"):
            for field in self.NUTRITION:
                with self.subTest(url=url_name, field=field):
                    data = {"name": "Bad", **self.NUTRITION, field: -1}
                    response = self.client.post(reverse(url_name), data)
                    self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
                    self.assertIn(field, response.data)

    def test_zero_is_allowed(self):
        data = {"name": "Water", "calories": 0, "proteins": 0, "fats": 0, "carbohydrates": 0}
        response = self.client.post(reverse("product-list"), data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_negative_value_on_update_is_rejected(self):
        dish = Dish.objects.create(name="Soup", owner=self.user, **self.NUTRITION)
        response = self.client.put(reverse("dish-detail", args=[dish.id]), {"calories": -5})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        dish.refresh_from_db()
        self.assertEqual(dish.calories, 100)
