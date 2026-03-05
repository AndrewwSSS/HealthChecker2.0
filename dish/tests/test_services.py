from django.test import TestCase
from account.models import Account
from dish.models import Dish
from dish.services import dish_update, dish_get_or_404


class DishServiceTests(TestCase):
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

    def test_dish_update(self):
        updated_dish = dish_update(
            dish=self.dish,
            data={"name": "Grilled Chicken"}
        )
        self.assertEqual(updated_dish.name, "Grilled Chicken")
        self.dish.refresh_from_db()
        self.assertEqual(self.dish.name, "Grilled Chicken")

    def test_dish_get_or_404(self):
        dish = dish_get_or_404(self.dish.id)
        self.assertEqual(dish, self.dish)
