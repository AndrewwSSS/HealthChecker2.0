from django.test import TestCase

from account.models import Account
from dish.models import Dish, Product
from dish.services import (
    dish_get_or_404,
    dish_update,
    product_get_or_404,
    product_update,
)


class ProductServiceTests(TestCase):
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

    def test_product_update(self):
        updated_product = product_update(
            product=self.product,
            data={"name": "Grilled Chicken"},
        )
        self.assertEqual(updated_product.name, "Grilled Chicken")
        self.product.refresh_from_db()
        self.assertEqual(self.product.name, "Grilled Chicken")

    def test_product_get_or_404(self):
        product = product_get_or_404(self.product.id)
        self.assertEqual(product, self.product)


class DishServiceTests(TestCase):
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
            calories=200,
            proteins=25,
            fats=8,
            carbohydrates=5,
            owner=self.user,
        )

    def test_dish_update(self):
        updated_dish = dish_update(
            dish=self.dish,
            data={"name": "Caesar Salad"},
        )
        self.assertEqual(updated_dish.name, "Caesar Salad")
        self.dish.refresh_from_db()
        self.assertEqual(self.dish.name, "Caesar Salad")

    def test_dish_update_with_products(self):
        updated_dish = dish_update(
            dish=self.dish,
            data={"product_ids": [self.product.id]},
        )
        self.assertEqual(updated_dish.products.count(), 1)

    def test_dish_get_or_404(self):
        dish = dish_get_or_404(self.dish.id)
        self.assertEqual(dish, self.dish)
