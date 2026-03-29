from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.test import APITestCase

from account.models import Account
from DailyMetrics.models import MeasurementType
from DailyMetrics.selectors import measurement_type_list
from DailyMetrics.services import measurement_type_create, measurement_type_delete, measurement_type_update


class MeasurementTypeModelTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="testuser", email="test@example.com")

    def test_system_type_has_no_owner(self):
        mt = MeasurementType.objects.create(name="water", unit="ml", category=MeasurementType.NUTRITION)
        self.assertIsNone(mt.owner)

    def test_user_type_has_owner(self):
        mt = MeasurementType.objects.create(name="mood", unit="pts", category=MeasurementType.BODY, owner=self.user)
        self.assertEqual(mt.owner, self.user)

    def test_system_name_unique(self):
        from django.db import IntegrityError
        MeasurementType.objects.create(name="water", unit="ml", category=MeasurementType.NUTRITION)
        with self.assertRaises(IntegrityError):
            MeasurementType.objects.create(name="water", unit="ml", category=MeasurementType.NUTRITION)

    def test_user_name_unique_per_user(self):
        from django.db import IntegrityError
        MeasurementType.objects.create(name="mood", unit="pts", category=MeasurementType.BODY, owner=self.user)
        with self.assertRaises(IntegrityError):
            MeasurementType.objects.create(name="mood", unit="pts", category=MeasurementType.BODY, owner=self.user)

    def test_same_name_allowed_for_different_users(self):
        other = Account.objects.create_user(username="other", email="other@example.com")
        MeasurementType.objects.create(name="mood", unit="pts", category=MeasurementType.BODY, owner=self.user)
        mt2 = MeasurementType.objects.create(name="mood", unit="pts", category=MeasurementType.BODY, owner=other)
        self.assertIsNotNone(mt2.id)


class MeasurementTypeServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="testuser", email="test@example.com")
        self.system_type = MeasurementType.objects.create(
            name="water", unit="ml", category=MeasurementType.NUTRITION
        )

    def test_create_user_type(self):
        mt = measurement_type_create(user=self.user, name="mood", unit="pts", category=MeasurementType.BODY)
        self.assertEqual(mt.owner, self.user)
        self.assertEqual(mt.name, "mood")

    def test_create_clashes_with_system_raises(self):
        with self.assertRaises(ValidationError):
            measurement_type_create(user=self.user, name="water", unit="ml", category=MeasurementType.NUTRITION)

    def test_delete_own_type(self):
        mt = measurement_type_create(user=self.user, name="mood", unit="pts", category=MeasurementType.BODY)
        measurement_type_delete(measurement_type_id=mt.id, user=self.user)
        self.assertFalse(MeasurementType.objects.filter(id=mt.id).exists())

    def test_delete_system_type_raises_404(self):
        from django.http import Http404
        with self.assertRaises(Http404):
            measurement_type_delete(measurement_type_id=self.system_type.id, user=self.user)

    def test_delete_other_users_type_raises_404(self):
        from django.http import Http404
        other = Account.objects.create_user(username="other", email="other@example.com")
        mt = measurement_type_create(user=other, name="mood", unit="pts", category=MeasurementType.BODY)
        with self.assertRaises(Http404):
            measurement_type_delete(measurement_type_id=mt.id, user=self.user)

    def test_update_type(self):
        mt = measurement_type_create(user=self.user, name="mood", unit="pts", category=MeasurementType.BODY)
        updated = measurement_type_update(measurement_type=mt, name="energy", unit="kcal")
        self.assertEqual(updated.name, "energy")
        self.assertEqual(updated.unit, "kcal")

    def test_update_name_to_system_name_raises(self):
        mt = measurement_type_create(user=self.user, name="mood", unit="pts", category=MeasurementType.BODY)
        with self.assertRaises(ValidationError):
            measurement_type_update(measurement_type=mt, name="water")

    def test_list_returns_system_and_own(self):
        mt_user = measurement_type_create(user=self.user, name="mood", unit="pts", category=MeasurementType.BODY)
        other = Account.objects.create_user(username="other", email="other@example.com")
        measurement_type_create(user=other, name="other_type", unit="x", category=MeasurementType.BODY)

        result = measurement_type_list(user=self.user)
        ids = list(result.values_list("id", flat=True))
        self.assertIn(self.system_type.id, ids)
        self.assertIn(mt_user.id, ids)
        self.assertEqual(result.count(), 2)


class MeasurementTypeViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser", email="test@example.com", password="pass"
        )
        self.client.force_authenticate(user=self.user)
        self.system_type = MeasurementType.objects.create(
            name="water", unit="ml", category=MeasurementType.NUTRITION
        )

    def test_list_measurement_types(self):
        url = reverse("measurement-type-list-create")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("results", response.data)
        self.assertEqual(len(response.data["results"]), 1)

    def test_list_includes_own_types(self):
        MeasurementType.objects.create(name="mood", unit="pts", category=MeasurementType.BODY, owner=self.user)
        url = reverse("measurement-type-list-create")
        response = self.client.get(url)
        self.assertEqual(len(response.data["results"]), 2)

    def test_create_measurement_type(self):
        url = reverse("measurement-type-list-create")
        data = {"name": "mood", "unit": "pts", "category": "body"}
        response = self.client.post(url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["name"], "mood")
        self.assertFalse(response.data["is_system"])

    def test_create_clashes_with_system_returns_400(self):
        url = reverse("measurement-type-list-create")
        response = self.client.post(url, {"name": "water", "unit": "ml", "category": "nutrition"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_delete_own_type(self):
        mt = MeasurementType.objects.create(name="mood", unit="pts", category=MeasurementType.BODY, owner=self.user)
        url = reverse("measurement-type-detail", kwargs={"measurement_type_id": mt.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

    def test_delete_system_type_returns_404(self):
        url = reverse("measurement-type-detail", kwargs={"measurement_type_id": self.system_type.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_update_own_type(self):
        mt = MeasurementType.objects.create(name="mood", unit="pts", category=MeasurementType.BODY, owner=self.user)
        url = reverse("measurement-type-detail", kwargs={"measurement_type_id": mt.id})
        response = self.client.put(url, {"name": "energy", "unit": "kcal", "category": "body"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["name"], "energy")

    def test_cannot_update_system_type(self):
        url = reverse("measurement-type-detail", kwargs={"measurement_type_id": self.system_type.id})
        response = self.client.put(url, {"name": "water2", "unit": "ml", "category": "nutrition"})
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_system_type_is_system_flag(self):
        url = reverse("measurement-type-list-create")
        response = self.client.get(url)
        water = next(r for r in response.data["results"] if r["name"] == "water")
        self.assertTrue(water["is_system"])
