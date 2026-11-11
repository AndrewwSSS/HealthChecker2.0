from datetime import datetime
from unittest import mock

from django.apps import apps
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITransactionTestCase

from account.models import Account
from common.exception_handler import UNIQUE_RULE_ERRORS, exception_handler
from dish.models import Product
from meal.models import MealProduct
from meal.services import meal_create

NUTRITION = {"calories": 100, "proteins": 5, "fats": 3, "carbohydrates": 10}


def _database_error(create):
    """Runs `create`, which must break a database rule, and returns the error."""
    try:
        with transaction.atomic():
            create()
    except IntegrityError as exc:
        return exc
    raise AssertionError("expected an IntegrityError")


class UniqueRuleListTests(TestCase):
    def test_every_rule_in_the_list_exists_in_the_models(self):
        model_rules = {
            constraint.name
            for model in apps.get_models()
            for constraint in model._meta.constraints
        }

        self.assertEqual(set(UNIQUE_RULE_ERRORS) - model_rules, set())


class ExceptionHandlerTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.product = Product.objects.create(name="Rice", owner=self.user, **NUTRITION)

    def test_duplicate_meal_item_becomes_a_400(self):
        meal = meal_create(user=self.user, date=datetime.now())
        MealProduct.objects.create(meal=meal, product=self.product, grams=100)
        exc = _database_error(lambda: MealProduct.objects.create(meal=meal, product=self.product, grams=50))

        response = exception_handler(exc, {})

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, ["This product is already in this meal. Change its grams instead."])

    def test_other_database_errors_are_left_alone(self):
        # Not a unique rule: DRF gets nothing back and the request fails with 500.
        exc = _database_error(lambda: Product.objects.create(name=None, owner=self.user, **NUTRITION))

        self.assertIsNone(exception_handler(exc, {}))


class DuplicateRaceApiTests(APITransactionTestCase):
    """Two identical requests at once: both pass the service's check, the database stops one.

    No test-wide transaction here, like a real request: after a database error that
    transaction would refuse the rest of the test's queries.
    """

    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(self.user)

    def test_second_product_with_the_same_name_gets_a_400_not_a_500(self):
        data = {"name": "Rice", **NUTRITION}
        self.client.post(reverse("product-list"), data)

        # Skip the check, as if both requests had passed it at the same moment.
        with mock.patch("dish.services._check_name_free"):
            response = self.client.post(reverse("product-list"), data)

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"name": ["You already have a product with this name."]})
        self.assertEqual(Product.objects.filter(name="Rice", owner=self.user).count(), 1)
