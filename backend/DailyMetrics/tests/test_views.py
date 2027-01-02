from datetime import timedelta

from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
from DailyMetrics.models import DailyMetricsRecord, MeasurementType, MeasurementValue


class DailyMetricsViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com",
            password="password123",
        )
        self.client.force_authenticate(user=self.user)
        self.water_type = MeasurementType.objects.create(
            name="water",
            unit="ml",
            category=MeasurementType.NUTRITION,
        )
        self.steps_type = MeasurementType.objects.create(
            name="steps",
            unit="steps",
            category=MeasurementType.ACTIVITY,
        )

    def test_get_daily_metrics(self):
        url = reverse("daily-metrics-get-or-create")
        response = self.client.post(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(DailyMetricsRecord.objects.count(), 1)

    def test_update_daily_metrics(self):
        # First create today's record
        today = timezone.now().date()
        record = DailyMetricsRecord.objects.create(user=self.user, date=today)

        url = reverse("daily-metrics-update")
        data = {
            "date": today.isoformat(),
            "measurements": {"water": 2000, "steps": 10000},
        }
        response = self.client.post(url, data, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            MeasurementValue.objects.get(record=record, measurement_type=self.water_type).value,
            2000,
        )

    def test_list_daily_metrics(self):
        date = timezone.now().date()
        DailyMetricsRecord.objects.create(user=self.user, date=date)
        url = reverse("daily-metrics-list")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("results", response.data)
        self.assertEqual(len(response.data["results"]), 1)


class ClearMeasurementTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)
        self.today = timezone.localdate()
        self.record = DailyMetricsRecord.objects.create(user=self.user, date=self.today)
        self.weight = MeasurementType.objects.create(name="weight", unit="kg", category=MeasurementType.BODY)
        self.waist = MeasurementType.objects.create(name="waist", unit="cm", category=MeasurementType.BODY)
        self._add_value(self.record, self.weight, 80)
        self._add_value(self.record, self.waist, 90)

    def _add_value(self, record, measurement_type, value):
        MeasurementValue.objects.create(record=record, measurement_type=measurement_type, value=value)

    def _save(self, measurements, url_name="daily-metrics-update"):
        data = {"date": self.today.isoformat(), "measurements": measurements}
        return self.client.post(reverse(url_name), data, format="json")

    def _saved_values(self, record):
        return dict(record.values.values_list("measurement_type__name", "value"))

    def test_null_deletes_only_that_value(self):
        for url_name in ("daily-metrics-update", "daily-metrics-get-or-create"):
            with self.subTest(url_name):
                MeasurementValue.objects.update_or_create(
                    record=self.record, measurement_type=self.weight, defaults={"value": 80}
                )

                response = self._save({"weight": None}, url_name)

                self.assertEqual(response.status_code, status.HTTP_200_OK)
                self.assertEqual(response.data["measurements"], {"waist": 90})
                self.assertEqual(self._saved_values(self.record), {"waist": 90})

    def test_missing_name_changes_nothing(self):
        self._save({"waist": 91})

        self.assertEqual(self._saved_values(self.record), {"weight": 80, "waist": 91})

    def test_null_for_a_value_never_saved_is_not_an_error(self):
        MeasurementType.objects.create(name="hips", unit="cm", category=MeasurementType.BODY)

        response = self._save({"hips": None})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(self._saved_values(self.record), {"weight": 80, "waist": 90})

    def test_null_keeps_other_days_and_other_users(self):
        yesterday = DailyMetricsRecord.objects.create(user=self.user, date=self.today - timedelta(days=1))
        self._add_value(yesterday, self.weight, 81)
        other_user = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        other_record = DailyMetricsRecord.objects.create(user=other_user, date=self.today)
        self._add_value(other_record, self.weight, 70)

        self._save({"weight": None})

        self.assertEqual(self._saved_values(yesterday), {"weight": 81})
        self.assertEqual(self._saved_values(other_record), {"weight": 70})

    def test_unknown_name_saves_nothing_from_the_request(self):
        response = self._save({"weight": None, "waist": 91, "unknown": 1})

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self._saved_values(self.record), {"weight": 80, "waist": 90})


class MeasurementTypeDuplicateNameTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)

    def _create(self, name):
        return MeasurementType.objects.create(name=name, unit="cm", category=MeasurementType.BODY, owner=self.user)

    def test_create_measurement_type_with_taken_own_name(self):
        self._create("Waist")
        data = {"name": "Waist", "unit": "cm", "category": MeasurementType.BODY}

        response = self.client.post(reverse("measurement-type-list-create"), data)

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("name", response.data)

    def test_rename_measurement_type_to_taken_own_name(self):
        self._create("Waist")
        hips = self._create("Hips")

        response = self.client.put(
            reverse("measurement-type-detail", args=[hips.id]), {"name": "Waist"}
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("name", response.data)
