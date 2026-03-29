from django.test import TestCase
from django.utils import timezone

from account.models import Account
from dish.models import Dish, Product
from meal.models import Meal, MealDish, MealProduct
from meal.services import (
    meal_add_dish,
    meal_add_product,
    meal_delete,
    meal_remove_dish,
    meal_remove_product,
    meal_totals_queryset,
    meal_update_dish,
    meal_update_product,
)


class MealServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com"
        )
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

    def test_meal_add_product(self):
        meal_add_product(self.meal.id, self.product.id, 200)
        self.assertEqual(self.meal.products.count(), 1)
        self.assertEqual(
            MealProduct.objects.get(meal=self.meal, product=self.product).grams, 200
        )

    def test_meal_remove_product(self):
        meal_add_product(self.meal.id, self.product.id, 200)
        meal_remove_product(self.meal.id, self.product.id)
        self.assertEqual(self.meal.products.count(), 0)

    def test_meal_update_product(self):
        meal_add_product(self.meal.id, self.product.id, 200)
        meal_update_product(self.meal.id, self.product.id, 300)
        self.assertEqual(
            MealProduct.objects.get(meal=self.meal, product=self.product).grams, 300
        )

    def test_meal_add_dish(self):
        meal_add_dish(self.meal.id, self.dish.id, 150)
        self.assertEqual(self.meal.dishes.count(), 1)
        self.assertEqual(
            MealDish.objects.get(meal=self.meal, dish=self.dish).grams, 150
        )

    def test_meal_remove_dish(self):
        meal_add_dish(self.meal.id, self.dish.id, 150)
        meal_remove_dish(self.meal.id, self.dish.id)
        self.assertEqual(self.meal.dishes.count(), 0)

    def test_meal_update_dish(self):
        meal_add_dish(self.meal.id, self.dish.id, 150)
        meal_update_dish(self.meal.id, self.dish.id, 300)
        self.assertEqual(
            MealDish.objects.get(meal=self.meal, dish=self.dish).grams, 300
        )

    def test_meal_delete(self):
        meal_delete(self.meal.id)
        self.assertEqual(Meal.objects.count(), 0)

    def test_meal_totals_queryset(self):
        meal_add_product(self.meal.id, self.product.id, 200)
        qs = Meal.objects.filter(id=self.meal.id)
        qs_with_totals = meal_totals_queryset(qs)
        meal = qs_with_totals.first()
        self.assertEqual(meal.total_calories, 330.0)
        self.assertEqual(meal.total_proteins, 62.0)
        self.assertEqual(meal.total_fats, 6.0)
        self.assertEqual(meal.total_carbohydrates, 0.0)
