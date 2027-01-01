from django.test import TestCase
from django.utils import timezone

from account.models import Account
from dish.models import Dish, Product
from meal.models import Meal
from meal.services import meal_add_dish, meal_add_product, saved_meal_create_from_meal

NUTRITION = {"calories": 200, "proteins": 10, "fats": 5, "carbohydrates": 8}


class UserDeletionTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@example.com", password="pass")
        self.other = Account.objects.create_user(username="o", email="o@example.com", password="pass")

    def test_private_and_public_items_are_deleted_with_the_user(self):
        for model in (Product, Dish):
            with self.subTest(model=model.__name__):
                model.objects.create(name="Private", owner=self.user, **NUTRITION)
                model.objects.create(name="Public", owner=self.user, is_public=True, **NUTRITION)

        self.user.delete()

        for model in (Product, Dish):
            with self.subTest(model=model.__name__):
                self.assertFalse(model.objects.filter(name__in=["Private", "Public"]).exists())

    def test_system_items_and_items_of_other_users_stay(self):
        kept = [
            model.objects.create(name=name, owner=owner, **NUTRITION)
            for model in (Product, Dish)
            for name, owner in (("System", None), ("Other", self.other))
        ]

        self.user.delete()

        for item in kept:
            with self.subTest(item=item):
                self.assertTrue(type(item).objects.filter(id=item.id).exists())

    def test_user_with_an_item_named_like_a_system_item_can_be_deleted(self):
        for model in (Product, Dish):
            model.objects.create(name="Oats", **NUTRITION)
            model.objects.create(name="Oats", owner=self.user, **NUTRITION)

        self.user.delete()

        for model in (Product, Dish):
            with self.subTest(model=model.__name__):
                self.assertEqual(model.objects.filter(name="Oats").count(), 1)

    def test_meals_of_other_users_keep_their_values(self):
        product = Product.objects.create(name="Bread", owner=self.user, is_public=True, **NUTRITION)
        dish = Dish.objects.create(name="Soup", owner=self.user, is_public=True, **NUTRITION)
        meal = Meal.objects.create(user=self.other, date=timezone.now())
        meal_add_product(meal.id, product.id, 50, user=self.other)
        meal_add_dish(meal.id, dish.id, 100, user=self.other)
        saved_meal = saved_meal_create_from_meal(meal=meal, name="Template", user=self.other)

        self.user.delete()

        self.assertEqual(Meal.objects.with_totals().get(id=meal.id).total_calories, 300)
        entries = {
            "product": [meal.mealproduct_set.get(), saved_meal.saved_products.get()],
            "dish": [meal.mealdish_set.get(), saved_meal.saved_dishes.get()],
        }
        for field, name, grams in (("product", "Bread", 50), ("dish", "Soup", 100)):
            for entry in entries[field]:
                with self.subTest(entry=type(entry).__name__):
                    self.assertIsNone(getattr(entry, field))
                    self.assertEqual((entry.name_snapshot, entry.grams, entry.calories_snapshot), (name, grams, 200))

    def test_dish_of_another_user_keeps_its_values_without_the_deleted_product(self):
        product = Product.objects.create(name="Bread", owner=self.user, is_public=True, **NUTRITION)
        dish = Dish.objects.create(name="Toast", owner=self.other, **NUTRITION)
        dish.products.add(product)

        self.user.delete()

        dish.refresh_from_db()
        self.assertEqual(dish.calories, 200)
        self.assertFalse(dish.products.exists())
