import io
from unittest import mock

from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
from training.models import TrainingPhoto
from training.services import training_create


def _make_image():
    buf = io.BytesIO()
    Image.new("RGB", (10, 10)).save(buf, format="JPEG")
    return SimpleUploadedFile("training.jpg", buf.getvalue(), content_type="image/jpeg")


class TrainingPhotoTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)
        training = training_create(user=self.user, training_type="power")
        self.url = reverse("training-photo-add", kwargs={"training_id": training.id})

    def test_add_photo(self):
        response = self.client.post(self.url, {"photo": _make_image()}, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(TrainingPhoto.objects.filter(id=response.data["id"]).exists())

    @mock.patch("common.validators.MAX_PHOTO_BYTES", 100)
    def test_add_photo_rejects_too_big_photo(self):
        response = self.client.post(self.url, {"photo": _make_image()}, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("10 MB", str(response.data["photo"]))
        self.assertFalse(TrainingPhoto.objects.exists())
