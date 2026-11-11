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
        # 404, not 400: the answer doesn't reveal that the meal exists.
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertFalse(SavedMeal.objects.filter(name="Stolen").exists())


class MealOwnershipTests(APITestCase):
    """A user can't read, change or delete another user's meals, or use their private products."""

    def setUp(self):
        self.victim = Account.objects.create_user(username="victim", email="v@example.com", password="Pass-12345")
        self.attacker = Account.objects.create_user(username="attacker", email="a@example.com", password="Pass-12345")
        self.product = Product.objects.create(
            name="Private oats", calories=380, proteins=13, fats=7, carbohydrates=60, owner=self.victim
        )
        self.dish = Dish.objects.create(
            name="Private stew", calories=120, proteins=9, fats=5, carbohydrates=8, owner=self.victim
        )
        self.meal = Meal.objects.create(date=timezone.now(), user=self.victim)
        MealProduct.objects.create(
            meal=self.meal, product=self.product, grams=100, name_snapshot="Private oats",
            calories_snapshot=380, proteins_snapshot=13, fats_snapshot=7, carbohydrates_snapshot=60,
        )
        MealDish.objects.create(
            meal=self.meal, dish=self.dish, grams=200, name_snapshot="Private stew",
            calories_snapshot=120, proteins_snapshot=9, fats_snapshot=5, carbohydrates_snapshot=8,
        )
        self.client.force_authenticate(user=self.attacker)

    def url(self, name, **kwargs):
        return reverse(name, kwargs={"meal_id": self.meal.id, **kwargs})

    def test_cannot_delete_another_users_meal(self):
        response = self.client.delete(self.url("meal-delete"))
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertTrue(Meal.objects.filter(id=self.meal.id).exists())

    def test_cannot_add_to_another_users_meal(self):
        own_product = Product.objects.create(
            name="Apple", calories=52, proteins=0, fats=0, carbohydrates=14, owner=self.attacker
        )
        response = self.client.post(self.url("meal-add-product"), {"product_id": own_product.id, "grams": 100})
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertFalse(MealProduct.objects.filter(meal=self.meal, product=own_product).exists())

    def test_cannot_change_or_remove_items_in_another_users_meal(self):
        checks = [
            ("put", "meal-update-product", {"product_id": self.product.id}, {"grams": 999}),
            ("delete", "meal-remove-product", {"product_id": self.product.id}, None),
            ("put", "meal-update-dish", {"dish_id": self.dish.id}, {"grams": 999}),
            ("delete", "meal-remove-dish", {"dish_id": self.dish.id}, None),
        ]
        for method, name, kwargs, data in checks:
            with self.subTest(name):
                response = getattr(self.client, method)(self.url(name, **kwargs), data)
                self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(MealProduct.objects.get(meal=self.meal).grams, 100)
        self.assertEqual(MealDish.objects.get(meal=self.meal).grams, 200)

    def test_cannot_add_another_users_private_product_or_dish(self):
        own_meal = Meal.objects.create(date=timezone.now(), user=self.attacker)
        url = lambda name: reverse(name, kwargs={"meal_id": own_meal.id})  # noqa: E731
        response = self.client.post(url("meal-add-product"), {"product_id": self.product.id, "grams": 100})
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        response = self.client.post(url("meal-add-dish"), {"dish_id": self.dish.id, "grams": 100})
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertFalse(MealProduct.objects.filter(meal=own_meal).exists())
        self.assertFalse(MealDish.objects.filter(meal=own_meal).exists())

    def test_can_add_public_and_system_products(self):
        own_meal = Meal.objects.create(date=timezone.now(), user=self.attacker)
        public = Product.objects.create(
            name="Shared rice", calories=130, proteins=3, fats=0, carbohydrates=28, owner=self.victim, is_public=True
        )
        system = Product.objects.create(name="Water", calories=0, proteins=0, fats=0, carbohydrates=0, owner=None)
        for product in (public, system):
            with self.subTest(product.name):
                response = self.client.post(
                    reverse("meal-add-product", kwargs={"meal_id": own_meal.id}),
                    {"product_id": product.id, "grams": 100},
                )
                self.assertEqual(response.status_code, status.HTTP_200_OK)


class MealDuplicateTests(APITestCase):
    """Duplicates get a clear 400 instead of a database error (500)."""

    def setUp(self):
        self.user = Account.objects.create_user(username="me", email="me@example.com", password="Pass-12345")
        self.client.force_authenticate(user=self.user)
        self.product = Product.objects.create(
            name="Chicken breast", calories=165, proteins=31, fats=3, carbohydrates=0, owner=self.user
        )
        self.dish = Dish.objects.create(
            name="Chicken salad", calories=100, proteins=10, fats=4, carbohydrates=2, owner=self.user
        )
        self.meal = Meal.objects.create(date=timezone.now(), user=self.user)

    def add(self, kind, item_id):
        url = reverse(f"meal-add-{kind}", kwargs={"meal_id": self.meal.id})
        return self.client.post(url, {f"{kind}_id": item_id, "grams": 100})

    def test_same_product_twice_returns_400(self):
        self.assertEqual(self.add("product", self.product.id).status_code, status.HTTP_200_OK)
        response = self.add("product", self.product.id)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Chicken breast is already in this meal", str(response.data))
        self.assertEqual(MealProduct.objects.filter(meal=self.meal).count(), 1)

    def test_same_dish_twice_returns_400(self):
        self.assertEqual(self.add("dish", self.dish.id).status_code, status.HTTP_200_OK)
        response = self.add("dish", self.dish.id)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Chicken salad is already in this meal", str(response.data))
        self.assertEqual(MealDish.objects.filter(meal=self.meal).count(), 1)

    def test_same_template_name_returns_400_on_name(self):
        url = reverse("saved-meals-list-create")
        self.assertEqual(
            self.client.post(url, {"meal_id": self.meal.id, "name": "Lunch"}).status_code, status.HTTP_201_CREATED
        )
        response = self.client.post(url, {"meal_id": self.meal.id, "name": "Lunch"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("name", response.data)
        self.assertEqual(SavedMeal.objects.filter(user=self.user, name="Lunch").count(), 1)

    def test_other_users_can_use_the_same_template_name(self):
        SavedMeal.objects.create(user=self.user, name="Lunch")
        other = Account.objects.create_user(username="other", email="o@example.com", password="Pass-12345")
        other_meal = Meal.objects.create(date=timezone.now(), user=other)
        self.client.force_authenticate(user=other)
        response = self.client.post(reverse("saved-meals-list-create"), {"meal_id": other_meal.id, "name": "Lunch"})
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)


class MealDefaultDateTests(APITestCase):
    """Without a date, a meal gets the time of the request, not of server start."""

    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)

    def test_create_meal_without_date_uses_now(self):
        before = timezone.now()

        response = self.client.post(reverse("meals-create"), {"meal_type": "lunch"})

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertGreaterEqual(Meal.objects.get(user=self.user).date, before)

    def test_load_saved_meal_without_date_uses_now(self):
        saved = SavedMeal.objects.create(user=self.user, name="Template")
        before = timezone.now()

        response = self.client.post(
            reverse("saved-meal-load", kwargs={"saved_meal_id": saved.id}), {"meal_type": "lunch"}
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertGreaterEqual(Meal.objects.get(user=self.user).date, before)
