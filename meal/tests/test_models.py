from django.test import TestCase
from django.utils import timezone

from account.models import Account
from dish.models import Dish, Product
from meal.models import Meal, MealDish, MealProduct


class MealModelTests(TestCase):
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

    def test_meal_creation(self):
        meal = Meal.objects.create(date=timezone.now(), user=self.user)
        self.assertEqual(meal.user, self.user)
        self.assertEqual(meal.products.count(), 0)
        self.assertEqual(meal.dishes.count(), 0)

    def test_meal_product_creation(self):
        meal = Meal.objects.create(date=timezone.now(), user=self.user)
        meal_product = MealProduct.objects.create(
            meal=meal, product=self.product, grams=200
        )
        self.assertEqual(meal.products.count(), 1)
        self.assertEqual(meal_product.grams, 200)

    def test_meal_dish_creation(self):
        meal = Meal.objects.create(date=timezone.now(), user=self.user)
        meal_dish = MealDish.objects.create(
            meal=meal, dish=self.dish, grams=150
        )
        self.assertEqual(meal.dishes.count(), 1)
        self.assertEqual(meal_dish.grams, 150)

    def test_meal_with_totals_from_product(self):
        meal = Meal.objects.create(date=timezone.now(), user=self.user)
        MealProduct.objects.create(
            meal=meal, product=self.product, grams=200  # 200g: 330 cal, 62g prot, 6g fat, 0g carb
        )
        meal_with_totals = Meal.objects.with_totals().get(id=meal.id)
        self.assertEqual(meal_with_totals.total_calories, 330.0)
        self.assertEqual(meal_with_totals.total_proteins, 62.0)
        self.assertEqual(meal_with_totals.total_fats, 6.0)
        self.assertEqual(meal_with_totals.total_carbohydrates, 0.0)

    def test_meal_with_totals_from_both_sources(self):
        meal = Meal.objects.create(date=timezone.now(), user=self.user)
        MealProduct.objects.create(
            meal=meal, product=self.product, grams=100  # 165 cal
        )
        MealDish.objects.create(
            meal=meal, dish=self.dish, grams=100  # 100 cal
        )
        meal_with_totals = Meal.objects.with_totals().get(id=meal.id)
        self.assertEqual(meal_with_totals.total_calories, 265.0)
