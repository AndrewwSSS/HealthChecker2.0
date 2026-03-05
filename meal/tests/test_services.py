from django.test import TestCase
from django.utils import timezone
from account.models import Account
from dish.models import Dish
from meal.models import Meal, MealDish
from meal.services import (
    meal_add_dish,
    meal_remove_dish,
    meal_update_dish,
    meal_delete,
    meal_totals_queryset
)


class MealServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com"
        )
        self.dish = Dish.objects.create(
            name="Chicken Breast",
            calories=165,
            proteins=31,
            fats=3,
            carbohydrates=0,
            created_by=self.user
        )
        self.meal = Meal.objects.create(
            date=timezone.now(),
            user=self.user
        )

    def test_meal_add_dish(self):
        meal_add_dish(self.meal.id, self.dish.id, 200)
        self.assertEqual(self.meal.dishes.count(), 1)
        self.assertEqual(MealDish.objects.get(meal=self.meal, dish=self.dish).grams, 200)

    def test_meal_remove_dish(self):
        meal_add_dish(self.meal.id, self.dish.id, 200)
        meal_remove_dish(self.meal.id, self.dish.id)
        self.assertEqual(self.meal.dishes.count(), 0)

    def test_meal_update_dish(self):
        meal_add_dish(self.meal.id, self.dish.id, 200)
        meal_update_dish(self.meal.id, self.dish.id, 300)
        self.assertEqual(MealDish.objects.get(meal=self.meal, dish=self.dish).grams, 300)

    def test_meal_delete(self):
        meal_delete(self.meal.id)
        self.assertEqual(Meal.objects.count(), 0)

    def test_meal_totals_queryset(self):
        meal_add_dish(self.meal.id, self.dish.id, 200)
        qs = Meal.objects.filter(id=self.meal.id)
        qs_with_totals = meal_totals_queryset(qs)
        meal = qs_with_totals.first()
        self.assertEqual(meal.total_calories, 330.0)
        self.assertEqual(meal.total_protein, 62.0)
        self.assertEqual(meal.total_fat, 6.0)
        self.assertEqual(meal.total_carbs, 0.0)
