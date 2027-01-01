from unittest import mock

from django.core.files.storage import default_storage
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import transaction
from django.test import TestCase

from account.models import Account
from dish.models import Dish, Product
from dish.services import dish_update, product_update
from training.models import TrainingPhoto
from training.services import training_add_photo, training_create, training_delete, training_delete_photo

NUTRITION = {"calories": 200, "proteins": 10, "fats": 5, "carbohydrates": 8}
UPDATES = [(Product, product_update, "product"), (Dish, dish_update, "dish")]


def _photo(name="photo.jpg"):
    return SimpleUploadedFile(name, b"image", content_type="image/jpeg")


class PhotoFileTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@example.com", password="pass")

    def _item(self, model, **data):
        return model.objects.create(name="Item", owner=self.user, **NUTRITION, **data)

    def _training_photo(self) -> TrainingPhoto:
        return training_add_photo(training=training_create(user=self.user), photo=_photo())

    def assertFileExists(self, name):
        self.assertTrue(default_storage.exists(name), f"{name} is missing")

    def assertFileDeleted(self, name):
        self.assertFalse(default_storage.exists(name), f"{name} is still in storage")

    def test_file_is_deleted_with_its_item(self):
        for model in (Product, Dish):
            with self.subTest(model=model.__name__):
                item = self._item(model, photo=_photo())
                name = item.photo.name
                self.assertFileExists(name)

                with self.captureOnCommitCallbacks(execute=True):
                    item.delete()

                self.assertFileDeleted(name)

    def test_item_without_a_photo_can_be_deleted(self):
        for model in (Product, Dish):
            with self.subTest(model=model.__name__):
                item = self._item(model)

                with self.captureOnCommitCallbacks(execute=True):
                    item.delete()

                self.assertFalse(model.objects.filter(name="Item").exists())

    def test_file_is_deleted_with_a_training_photo(self):
        photo = self._training_photo()
        name = photo.photo.name

        with self.captureOnCommitCallbacks(execute=True):
            training_delete_photo(photo_id=photo.id, user=self.user)

        self.assertFileDeleted(name)

    def test_files_are_deleted_with_their_training(self):
        photo = self._training_photo()
        name = photo.photo.name

        with self.captureOnCommitCallbacks(execute=True):
            training_delete(training_id=photo.training_id, user=self.user)

        self.assertFileDeleted(name)

    def test_files_are_deleted_with_their_user(self):
        other = Account.objects.create_user(username="o", email="o@example.com", password="pass")
        kept = Product.objects.create(name="Kept", owner=other, photo=_photo(), **NUTRITION).photo.name
        names = [
            self._item(Product, photo=_photo()).photo.name,
            self._item(Dish, photo=_photo()).photo.name,
            self._training_photo().photo.name,
        ]

        with self.captureOnCommitCallbacks(execute=True):
            self.user.delete()

        for name in names:
            with self.subTest(name=name):
                self.assertFileDeleted(name)
        self.assertFileExists(kept)

    def test_old_file_is_deleted_when_the_photo_is_replaced(self):
        for model, update, argument in UPDATES:
            with self.subTest(model=model.__name__):
                item = self._item(model, photo=_photo("old.jpg"))
                old_name = item.photo.name

                with self.captureOnCommitCallbacks(execute=True):
                    update(**{argument: item}, data={"photo": _photo("new.jpg")})

                item.refresh_from_db()
                self.assertFileExists(item.photo.name)
                self.assertFileDeleted(old_name)

    def test_file_is_deleted_when_the_photo_is_removed(self):
        for model, update, argument in UPDATES:
            with self.subTest(model=model.__name__):
                item = self._item(model, photo=_photo())
                name = item.photo.name

                with self.captureOnCommitCallbacks(execute=True):
                    update(**{argument: item}, data={"photo": None})

                item.refresh_from_db()
                self.assertFalse(item.photo)
                self.assertFileDeleted(name)

    def test_file_stays_when_other_fields_change(self):
        for model, update, argument in UPDATES:
            with self.subTest(model=model.__name__):
                item = self._item(model, photo=_photo())

                with self.captureOnCommitCallbacks(execute=True):
                    update(**{argument: item}, data={"calories": 300})

                item.refresh_from_db()
                self.assertFileExists(item.photo.name)

    def test_file_stays_when_the_deletion_is_rolled_back(self):
        item = self._item(Product, photo=_photo())
        name = item.photo.name

        with self.captureOnCommitCallbacks(execute=True):
            with self.assertRaises(RuntimeError), transaction.atomic():
                item.delete()
                raise RuntimeError

        self.assertTrue(Product.objects.filter(name="Item").exists())
        self.assertFileExists(name)

    def test_item_is_deleted_and_the_error_logged_when_storage_is_down(self):
        item = self._item(Product, photo=_photo())
        name = item.photo.name

        with (
            mock.patch.object(default_storage, "delete", side_effect=ConnectionError),
            self.assertLogs("common.files", level="ERROR") as logs,
            self.captureOnCommitCallbacks(execute=True),
        ):
            item.delete()

        self.assertFalse(Product.objects.filter(name="Item").exists())
        self.assertIn(name, logs.output[0])
