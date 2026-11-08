from django.test import TestCase

from account.models import Account
from dish.models import Product


class ProductModelTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com"
        )

    def test_product_creation(self):
        product = Product.objects.create(
            name="Chicken Breast",
            calories=165,
            proteins=31,
            fats=3,
            carbohydrates=0,
            owner=self.user,
        )
        self.assertEqual(product.name, "Chicken Breast")
        self.assertEqual(product.owner, self.user)

    def test_product_str_representation(self):
        product = Product.objects.create(
            name="Chicken Breast",
            calories=165,
            proteins=31,
            fats=3,
            carbohydrates=0,
            owner=self.user,
        )
        self.assertEqual(str(product), "Chicken Breast (165/31/3/0)")

    def test_system_product_has_no_owner(self):
        product = Product.objects.create(
            name="Average Oats",
            calories=389,
            proteins=17,
            fats=7,
            carbohydrates=66,
        )
        self.assertIsNone(product.owner)
