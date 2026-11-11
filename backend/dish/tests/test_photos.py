import io
from unittest import mock

from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
from dish.models import Dish, Product


def _make_image(name="test.jpg", fmt="JPEG"):
    buf = io.BytesIO()
    img = Image.new("RGB", (10, 10), color=(255, 0, 0))
    img.save(buf, format=fmt)
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type="image/jpeg")


class ProductPhotoTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="u", email="u@test.com", password="pass"
        )
        self.client.force_authenticate(user=self.user)

    def test_create_product_with_photo(self):
        url = reverse("product-list")
        data = {
            "name": "Steak",
            "calories": 250,
            "proteins": 26,
            "fats": 15,
            "carbohydrates": 0,
            "photo": _make_image(),
        }
        response = self.client.post(url, data, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn("photo", response.data)
        self.assertIsNotNone(response.data["photo"])
        product = Product.objects.get(id=response.data["id"])
        self.assertTrue(bool(product.photo))

    def test_create_product_without_photo(self):
        url = reverse("product-list")
        data = {
            "name": "Steak",
            "calories": 250,
            "proteins": 26,
            "fats": 15,
            "carbohydrates": 0,
        }
        response = self.client.post(url, data, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(response.data["photo"])

    def test_update_product_photo(self):
        product = Product.objects.create(
            name="Chicken", calories=165, proteins=31, fats=3, carbohydrates=0, owner=self.user
        )
        url = reverse("product-detail", kwargs={"pk": product.id})
        data = {"photo": _make_image("updated.jpg")}

        response = self.client.put(url, data, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(response.data["photo"])
        product.refresh_from_db()
        self.assertTrue(bool(product.photo))

    def test_photo_returned_in_list(self):
        Product.objects.create(
            name="Chicken", calories=165, proteins=31, fats=3, carbohydrates=0,
            owner=self.user, photo=_make_image("list.jpg"),
        )
        url = reverse("product-list")
        response = self.client.get(url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("photo", response.data["results"][0])

    def test_photo_returned_in_retrieve(self):
        product = Product.objects.create(
            name="Chicken", calories=165, proteins=31, fats=3, carbohydrates=0,
            owner=self.user, photo=_make_image("retrieve.jpg"),
        )
        url = reverse("product-detail", kwargs={"pk": product.id})
        response = self.client.get(url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("photo", response.data)
        self.assertIsNotNone(response.data["photo"])


    @mock.patch("common.validators.MAX_PHOTO_BYTES", 100)
    def test_create_product_rejects_too_big_photo(self):
        data = {"name": "Steak", "calories": 250, "proteins": 26, "fats": 15, "carbohydrates": 0, "photo": _make_image()}
        response = self.client.post(reverse("product-list"), data, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("10 MB", str(response.data["photo"]))
        self.assertFalse(Product.objects.filter(name="Steak").exists())


class DishPhotoTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="u", email="u@test.com", password="pass"
        )
        self.client.force_authenticate(user=self.user)

    def test_create_dish_with_photo(self):
        url = reverse("dish-list")
        data = {
            "name": "Caesar Salad",
            "calories": 300,
            "proteins": 20,
            "fats": 15,
            "carbohydrates": 10,
            "photo": _make_image("dish.jpg"),
        }
        response = self.client.post(url, data, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn("photo", response.data)
        self.assertIsNotNone(response.data["photo"])
        dish = Dish.objects.get(id=response.data["id"])
        self.assertTrue(bool(dish.photo))

    def test_create_dish_without_photo(self):
        url = reverse("dish-list")
        data = {
            "name": "Caesar Salad",
            "calories": 300,
            "proteins": 20,
            "fats": 15,
            "carbohydrates": 10,
        }
        response = self.client.post(url, data, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(response.data["photo"])

    def test_update_dish_photo(self):
        dish = Dish.objects.create(
            name="Salad", calories=200, proteins=10, fats=5, carbohydrates=15, owner=self.user
        )
        url = reverse("dish-detail", kwargs={"pk": dish.id})
        data = {"photo": _make_image("updated_dish.jpg")}

        response = self.client.put(url, data, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(response.data["photo"])
        dish.refresh_from_db()
        self.assertTrue(bool(dish.photo))

    def test_photo_returned_in_list(self):
        Dish.objects.create(
            name="Salad", calories=200, proteins=10, fats=5, carbohydrates=15,
            owner=self.user, photo=_make_image("dish_list.jpg"),
        )
        url = reverse("dish-list")
        response = self.client.get(url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("photo", response.data["results"][0])

    def test_photo_returned_in_retrieve(self):
        dish = Dish.objects.create(
            name="Salad", calories=200, proteins=10, fats=5, carbohydrates=15,
            owner=self.user, photo=_make_image("dish_retrieve.jpg"),
        )
        url = reverse("dish-detail", kwargs={"pk": dish.id})
        response = self.client.get(url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("photo", response.data)
        self.assertIsNotNone(response.data["photo"])

    @mock.patch("common.validators.MAX_PHOTO_BYTES", 100)
    def test_create_dish_rejects_too_big_photo(self):
        data = {"name": "Caesar Salad", "calories": 300, "proteins": 20, "fats": 15, "carbohydrates": 10, "photo": _make_image("dish.jpg")}
        response = self.client.post(reverse("dish-list"), data, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("10 MB", str(response.data["photo"]))
        self.assertFalse(Dish.objects.filter(name="Caesar Salad").exists())
