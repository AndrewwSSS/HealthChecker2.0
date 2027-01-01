from datetime import timedelta
from io import StringIO
from unittest import mock

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from account.models import Account
from dish.models import Dish, Product
from training.models import TrainingPhoto
from training.services import training_create

NUTRITION = {"calories": 200, "proteins": 10, "fats": 5, "carbohydrates": 8}


class DeleteOrphanPhotosTests(TestCase):
    def setUp(self):
        # Other tests leave files in the shared in-memory storage; changing the setting starts an empty one.
        empty_storage = override_settings(STORAGES={**settings.STORAGES})
        empty_storage.enable()
        self.addCleanup(empty_storage.disable)

    def _save(self, name) -> str:
        return default_storage.save(name, ContentFile(b"image"))

    def _run(self, *args, hours_later=25) -> str:
        out = StringIO()
        later = timezone.now() + timedelta(hours=hours_later)
        with mock.patch("common.management.commands.delete_orphan_photos.timezone.now", return_value=later):
            call_command("delete_orphan_photos", *args, stdout=out)
        return out.getvalue()

    def test_only_lists_unused_files_by_default(self):
        name = self._save("products/unused.jpg")

        output = self._run()

        self.assertIn(name, output)
        self.assertIn("Unused files: 1", output)
        self.assertTrue(default_storage.exists(name))

    def test_deletes_unused_files_from_every_photo_folder(self):
        names = [self._save(f"{folder}/unused.jpg") for folder in ("products", "dishes", "trainings")]

        output = self._run("--delete")

        self.assertIn("Deleted files: 3", output)
        for name in names:
            with self.subTest(name=name):
                self.assertFalse(default_storage.exists(name))

    def test_keeps_files_that_a_row_uses(self):
        user = Account.objects.create_user(username="u", email="u@example.com", password="pass")
        photo = ContentFile(b"image", name="used.jpg")
        names = [
            Product.objects.create(name="Item", photo=photo, **NUTRITION).photo.name,
            Dish.objects.create(name="Item", photo=photo, **NUTRITION).photo.name,
            TrainingPhoto.objects.create(training=training_create(user=user), photo=photo).photo.name,
        ]
        Product.objects.create(name="Without a photo", **NUTRITION)

        output = self._run("--delete")

        self.assertIn("Deleted files: 0", output)
        for name in names:
            with self.subTest(name=name):
                self.assertTrue(default_storage.exists(name))

    def test_keeps_new_files(self):
        name = self._save("products/uploading.jpg")

        output = self._run("--delete", hours_later=23)

        self.assertIn("Deleted files: 0", output)
        self.assertTrue(default_storage.exists(name))

    def test_keeps_files_outside_the_photo_folders(self):
        name = self._save("exports/report.jpg")

        self._run("--delete")

        self.assertTrue(default_storage.exists(name))

    def test_works_with_an_empty_storage(self):
        self.assertIn("Unused files: 0", self._run())
