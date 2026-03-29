from django.test import TestCase
from django.utils import timezone

from account.models import Account
from dish.models import Dish, Product
from meal.models import Meal, MealDish, MealProduct, MealType, SavedMeal, SavedMealDish, SavedMealProduct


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

    def test_meal_creation_default_type(self):
        meal = Meal.objects.create(date=timezone.now(), user=self.user)
        self.assertEqual(meal.meal_type, MealType.SNACK)

    def test_meal_creation_with_type(self):
        meal = Meal.objects.create(
            date=timezone.now(), user=self.user, meal_type=MealType.BREAKFAST
        )
        self.assertEqual(meal.meal_type, "breakfast")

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

    def _make_meal_product(self, meal, product, grams):
        return MealProduct.objects.create(
            meal=meal,
            product=product,
            grams=grams,
            name_snapshot=product.name,
            calories_snapshot=product.calories,
            proteins_snapshot=product.proteins,
            fats_snapshot=product.fats,
            carbohydrates_snapshot=product.carbohydrates,
        )

    def _make_meal_dish(self, meal, dish, grams):
        return MealDish.objects.create(
            meal=meal,
            dish=dish,
            grams=grams,
            name_snapshot=dish.name,
            calories_snapshot=dish.calories,
            proteins_snapshot=dish.proteins,
            fats_snapshot=dish.fats,
            carbohydrates_snapshot=dish.carbohydrates,
        )

    def test_meal_with_totals_from_product(self):
        meal = Meal.objects.create(date=timezone.now(), user=self.user)
        self._make_meal_product(meal, self.product, 200)
        meal_with_totals = Meal.objects.with_totals().get(id=meal.id)
        self.assertEqual(meal_with_totals.total_calories, 330.0)
        self.assertEqual(meal_with_totals.total_proteins, 62.0)
        self.assertEqual(meal_with_totals.total_fats, 6.0)
        self.assertEqual(meal_with_totals.total_carbohydrates, 0.0)

    def test_meal_with_totals_from_both_sources(self):
        meal = Meal.objects.create(date=timezone.now(), user=self.user)
        self._make_meal_product(meal, self.product, 100)
        self._make_meal_dish(meal, self.dish, 100)
        meal_with_totals = Meal.objects.with_totals().get(id=meal.id)
        self.assertEqual(meal_with_totals.total_calories, 265.0)

    def test_totals_preserved_after_product_deleted(self):
        meal = Meal.objects.create(date=timezone.now(), user=self.user)
        self._make_meal_product(meal, self.product, 200)
        self.product.delete()
        meal_with_totals = Meal.objects.with_totals().get(id=meal.id)
        self.assertEqual(meal_with_totals.total_calories, 330.0)
        self.assertEqual(meal_with_totals.total_proteins, 62.0)

    def test_totals_preserved_after_dish_deleted(self):
        meal = Meal.objects.create(date=timezone.now(), user=self.user)
        self._make_meal_dish(meal, self.dish, 100)
        self.dish.delete()
        meal_with_totals = Meal.objects.with_totals().get(id=meal.id)
        self.assertEqual(meal_with_totals.total_calories, 100.0)

    def test_saved_meal_creation(self):
        saved_meal = SavedMeal.objects.create(user=self.user, name="My Template")
        self.assertEqual(saved_meal.name, "My Template")
        self.assertEqual(saved_meal.user, self.user)

    def test_saved_meal_with_product_and_dish(self):
        saved_meal = SavedMeal.objects.create(user=self.user, name="My Template")
        SavedMealProduct.objects.create(
            saved_meal=saved_meal, product=self.product, grams=200,
            name_snapshot=self.product.name,
            calories_snapshot=self.product.calories,
            proteins_snapshot=self.product.proteins,
            fats_snapshot=self.product.fats,
            carbohydrates_snapshot=self.product.carbohydrates,
        )
        SavedMealDish.objects.create(
            saved_meal=saved_meal, dish=self.dish, grams=150,
            name_snapshot=self.dish.name,
            calories_snapshot=self.dish.calories,
            proteins_snapshot=self.dish.proteins,
            fats_snapshot=self.dish.fats,
            carbohydrates_snapshot=self.dish.carbohydrates,
        )
        self.assertEqual(saved_meal.saved_products.count(), 1)
        self.assertEqual(saved_meal.saved_dishes.count(), 1)
