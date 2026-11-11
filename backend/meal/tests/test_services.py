from django.test import TestCase
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from account.models import Account
from dish.models import Dish, Product
from meal.models import Meal, MealDish, MealProduct, MealType, SavedMeal
from meal.services import (
    meal_add_dish,
    meal_add_product,
    meal_create,
    meal_create_from_saved,
    meal_delete,
    meal_remove_dish,
    meal_remove_product,
    meal_totals_queryset,
    meal_update_dish,
    meal_update_product,
    saved_meal_create_from_meal,
    saved_meal_delete,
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

    def test_meal_create_default_snack(self):
        meal = meal_create(user=self.user, date=timezone.now())
        self.assertEqual(meal.meal_type, MealType.SNACK)

    def test_meal_create_with_type(self):
        meal = meal_create(user=self.user, date=timezone.now(), meal_type=MealType.BREAKFAST)
        self.assertEqual(meal.meal_type, MealType.BREAKFAST)

    def test_meal_create_duplicate_breakfast_raises(self):
        meal_create(user=self.user, date=timezone.now(), meal_type=MealType.BREAKFAST)
        with self.assertRaises(ValidationError):
            meal_create(user=self.user, date=timezone.now(), meal_type=MealType.BREAKFAST)

    def test_meal_create_duplicate_snack_allowed(self):
        meal_create(user=self.user, date=timezone.now(), meal_type=MealType.SNACK)
        meal2 = meal_create(user=self.user, date=timezone.now(), meal_type=MealType.SNACK)
        self.assertIsNotNone(meal2.id)

    def test_meal_add_product(self):
        meal_add_product(self.meal.id, self.product.id, 200, user=self.user)
        self.assertEqual(self.meal.products.count(), 1)

    def test_meal_remove_product(self):
        meal_add_product(self.meal.id, self.product.id, 200, user=self.user)
        meal_remove_product(self.meal.id, self.product.id, user=self.user)
        self.assertEqual(self.meal.products.count(), 0)

    def test_meal_update_product(self):
        meal_add_product(self.meal.id, self.product.id, 200, user=self.user)
        meal_update_product(self.meal.id, self.product.id, 300, user=self.user)
        self.assertEqual(
            MealProduct.objects.get(meal=self.meal, product=self.product).grams, 300
        )

    def test_meal_add_dish(self):
        meal_add_dish(self.meal.id, self.dish.id, 150, user=self.user)
        self.assertEqual(self.meal.dishes.count(), 1)

    def test_meal_remove_dish(self):
        meal_add_dish(self.meal.id, self.dish.id, 150, user=self.user)
        meal_remove_dish(self.meal.id, self.dish.id, user=self.user)
        self.assertEqual(self.meal.dishes.count(), 0)

    def test_meal_update_dish(self):
        meal_add_dish(self.meal.id, self.dish.id, 150, user=self.user)
        meal_update_dish(self.meal.id, self.dish.id, 300, user=self.user)
        self.assertEqual(
            MealDish.objects.get(meal=self.meal, dish=self.dish).grams, 300
        )

    def test_meal_delete(self):
        meal_delete(self.meal.id, user=self.user)
        self.assertEqual(Meal.objects.count(), 0)

    def test_meal_totals_queryset(self):
        meal_add_product(self.meal.id, self.product.id, 200, user=self.user)
        qs = Meal.objects.filter(id=self.meal.id)
        meal = meal_totals_queryset(qs).first()
        self.assertEqual(meal.total_calories, 330.0)
        self.assertEqual(meal.total_proteins, 62.0)
        self.assertEqual(meal.total_fats, 6.0)
        self.assertEqual(meal.total_carbohydrates, 0.0)

    def test_totals_preserved_after_product_deleted(self):
        meal = Meal.objects.create(date=timezone.now(), user=self.user)
        meal_add_product(meal.id, self.product.id, 200, user=self.user)
        self.product.delete()
        result = meal_totals_queryset(Meal.objects.filter(id=meal.id)).first()
        self.assertEqual(result.total_calories, 330.0)

    def test_snapshot_fields_populated_on_add(self):
        meal = Meal.objects.create(date=timezone.now(), user=self.user)
        meal_add_product(meal.id, self.product.id, 100, user=self.user)
        mp = MealProduct.objects.get(meal=meal)
        self.assertEqual(mp.name_snapshot, "Chicken Breast")
        self.assertEqual(mp.calories_snapshot, 165)
        self.assertEqual(mp.proteins_snapshot, 31)


class SavedMealServiceTests(TestCase):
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
        MealProduct.objects.create(
            meal=self.meal, product=self.product, grams=200,
            name_snapshot=self.product.name,
            calories_snapshot=self.product.calories,
            proteins_snapshot=self.product.proteins,
            fats_snapshot=self.product.fats,
            carbohydrates_snapshot=self.product.carbohydrates,
        )
        MealDish.objects.create(
            meal=self.meal, dish=self.dish, grams=150,
            name_snapshot=self.dish.name,
            calories_snapshot=self.dish.calories,
            proteins_snapshot=self.dish.proteins,
            fats_snapshot=self.dish.fats,
            carbohydrates_snapshot=self.dish.carbohydrates,
        )

    def test_saved_meal_create_from_meal(self):
        saved_meal = saved_meal_create_from_meal(
            meal=self.meal, name="My Template", user=self.user
        )
        self.assertEqual(saved_meal.name, "My Template")
        self.assertEqual(saved_meal.saved_products.count(), 1)
        self.assertEqual(saved_meal.saved_dishes.count(), 1)
        self.assertEqual(saved_meal.saved_products.first().grams, 200)

    def test_saved_meal_create_from_other_users_meal_raises(self):
        other_user = Account.objects.create_user(
            username="other", email="other@example.com"
        )
        with self.assertRaises(ValidationError):
            saved_meal_create_from_meal(
                meal=self.meal, name="Stolen", user=other_user
            )

    def test_meal_create_from_saved(self):
        saved_meal = saved_meal_create_from_meal(
            meal=self.meal, name="My Template", user=self.user
        )
        new_meal = meal_create_from_saved(
            saved_meal_id=saved_meal.id,
            date=timezone.now(),
            meal_type=MealType.LUNCH,
            user=self.user,
        )
        self.assertEqual(new_meal.meal_type, MealType.LUNCH)
        self.assertEqual(new_meal.products.count(), 1)
        self.assertEqual(new_meal.dishes.count(), 1)
        self.assertEqual(
            MealProduct.objects.get(meal=new_meal).grams, 200
        )

    def test_saved_meal_delete(self):
        saved_meal = saved_meal_create_from_meal(
            meal=self.meal, name="My Template", user=self.user
        )
        saved_meal_delete(saved_meal_id=saved_meal.id, user=self.user)
        self.assertEqual(SavedMeal.objects.count(), 0)

    def test_saved_meal_delete_other_users_raises_404(self):
        other_user = Account.objects.create_user(
            username="other", email="other@example.com"
        )
        saved_meal = saved_meal_create_from_meal(
            meal=self.meal, name="My Template", user=self.user
        )
        from django.http import Http404
        with self.assertRaises(Http404):
            saved_meal_delete(saved_meal_id=saved_meal.id, user=other_user)
