from django.urls import reverse
from rest_framework.test import APITestCase

from account.models import Account
from dish.models import Dish, Product

NUTRITION = {"calories": 100, "proteins": 10, "fats": 5, "carbohydrates": 8}


class NutritionListOrderingMixin:
    """Ordering checks shared by the product and dish lists."""

    model = None
    url_name = None

    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@example.com", password="pass")
        self.other = Account.objects.create_user(username="o", email="o@example.com", password="pass")
        self.client.force_authenticate(user=self.user)

    def create(self, name, **kwargs):
        return self.model.objects.create(name=name, **NUTRITION, **kwargs)

    def get_ids(self, **params):
        response = self.client.get(reverse(self.url_name), params)
        return [item["id"] for item in response.data["results"]]

    def test_list_is_ordered_by_name(self):
        cherry = self.create("Cherry")
        apple = self.create("Apple", owner=self.user)
        banana = self.create("Banana")

        self.assertEqual(self.get_ids(), [apple.id, banana.id, cherry.id])
        self.assertEqual(self.get_ids(calories_min=1), [apple.id, banana.id, cherry.id])

    def test_same_names_are_ordered_by_id_after_an_update(self):
        first = self.create("Apple", owner=self.user)
        second = self.create("Apple", owner=self.other, is_public=True)

        first.save()

        self.assertEqual(self.get_ids(), [first.id, second.id])

    def test_update_between_pages_does_not_repeat_or_skip_items(self):
        items = [self.create(name) for name in ("Apple", "Banana", "Cherry", "Date")]

        first_page = self.get_ids(limit=2, offset=0)
        items[0].save()
        second_page = self.get_ids(limit=2, offset=2)

        self.assertEqual(first_page + second_page, [item.id for item in items])


class ProductOrderingTests(NutritionListOrderingMixin, APITestCase):
    model = Product
    url_name = "product-list"


class DishOrderingTests(NutritionListOrderingMixin, APITestCase):
    model = Dish
    url_name = "dish-list"
