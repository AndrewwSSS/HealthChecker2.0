import io
from unittest import mock

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase
from django.urls import reverse
from django.utils import timezone
from PIL import Image
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.test import APITestCase

from account.models import Account
from common.fields import PhotoField
from meal.models import Meal
from training.services import training_create


def _photo(fmt, name="photo.jpg"):
    buf = io.BytesIO()
    Image.new("RGB", (10, 10), color=(200, 30, 30)).save(buf, format=fmt)
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/jpeg")


class PhotoFieldTests(SimpleTestCase):
    def test_the_whole_file_can_be_read_afterwards(self):
        photo = _photo("PNG")
        content = photo.read()
        photo.seek(0)

        result = PhotoField().run_validation(photo)

        self.assertEqual(result.read(), content)
        self.assertEqual(result.content_type, "image/png")  # from the content, not from the browser

    def test_a_phone_photo_with_several_pictures_is_accepted(self):
        buf = io.BytesIO()
        picture = Image.new("RGB", (10, 10))
        picture.save(buf, format="MPO", save_all=True, append_images=[picture])

        PhotoField().run_validation(SimpleUploadedFile("phone.jpg", buf.getvalue()))

    def test_a_broken_file_is_rejected(self):
        for content in (b"not an image", b"\xff\xd8\xff broken", _photo("PNG").read()[:40]):
            with self.subTest(content=content[:12]), self.assertRaisesMessage(ValidationError, "JPEG, PNG or WebP"):
                PhotoField().run_validation(SimpleUploadedFile("photo.jpg", content))

    @mock.patch("common.validators.MAX_PHOTO_BYTES", 10)
    def test_a_too_big_file_is_rejected_before_it_is_opened(self):
        with mock.patch("common.fields.Image.open") as image_open, self.assertRaisesMessage(ValidationError, "10 MB"):
            PhotoField().run_validation(_photo("JPEG"))

        image_open.assert_not_called()


class PhotoTypeTests(APITestCase):
    """Every endpoint that takes a photo accepts the same types as the frontend."""

    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)
        training = training_create(user=self.user, training_type="power")
        meal = Meal.objects.create(user=self.user, date=timezone.now(), meal_type="lunch")
        food = {"calories": 250, "proteins": 26, "fats": 15, "carbohydrates": 0}
        self.endpoints = [
            (reverse("product-list"), food),
            (reverse("dish-list"), food),
            (reverse("training-photo-add", kwargs={"training_id": training.id}), {}),
            (reverse("meal-analyze-photo", kwargs={"meal_id": meal.id}), {}),
        ]

    def test_other_image_types_are_rejected(self):
        for url, data in self.endpoints:
            for fmt in ("GIF", "BMP", "TIFF"):
                with self.subTest(url=url, fmt=fmt):
                    response = self.client.post(url, {**data, "name": fmt, "photo": _photo(fmt)}, format="multipart")

                    self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
                    self.assertIn("JPEG, PNG or WebP", str(response.data["photo"]))

    def test_jpeg_png_and_webp_are_accepted(self):
        for url, data in self.endpoints:
            for fmt in ("JPEG", "PNG", "WEBP"):
                with self.subTest(url=url, fmt=fmt):
                    response = self.client.post(url, {**data, "name": fmt, "photo": _photo(fmt, f"photo.{fmt.lower()}")}, format="multipart")

                    self.assertIn(response.status_code, (status.HTTP_200_OK, status.HTTP_201_CREATED))
