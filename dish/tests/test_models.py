from django.test import TestCase
from account.models import Account
from dish.models import Dish


class DishModelTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com"
        )

    def test_dish_creation(self):
        dish = Dish.objects.create(
            name="Chicken Breast",
            calories=165,
            proteins=31,
            fats=3,
            carbohydrates=0,
            created_by=self.user
        )
        self.assertEqual(dish.name, "Chicken Breast")
        self.assertEqual(dish.created_by, self.user)

    def test_dish_str_representation(self):
        dish = Dish.objects.create(
            name="Chicken Breast",
            calories=165,
            proteins=31,
            fats=3,
            carbohydrates=0,
            created_by=self.user
        )
        self.assertEqual(str(dish), "Chicken Breast (165/31/3/0)")
