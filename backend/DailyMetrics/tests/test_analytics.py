from datetime import date, timedelta

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
from DailyMetrics.models import DailyMetricsRecord, MeasurementType, MeasurementValue
from DailyMetrics.selectors import measurement_analytics


def _make_record(user, d, mt, value):
    record, _ = DailyMetricsRecord.objects.get_or_create(user=user, date=d)
    MeasurementValue.objects.create(record=record, measurement_type=mt, value=value)
    return record


class MeasurementAnalyticsSelectorTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="u", email="u@test.com", password="pass"
        )
        self.mt = MeasurementType.objects.create(
            name="weight", unit="kg", category="body"
        )
        self.today = date.today()

    def test_returns_correct_stats(self):
        _make_record(self.user, self.today - timedelta(days=2), self.mt, 80.0)
        _make_record(self.user, self.today - timedelta(days=1), self.mt, 82.0)
        _make_record(self.user, self.today, self.mt, 81.0)

        result = measurement_analytics(user=self.user, measurement_type_id=self.mt.id)

        self.assertEqual(result["count"], 3)
        self.assertEqual(result["min"], 80.0)
        self.assertEqual(result["max"], 82.0)
        self.assertAlmostEqual(result["avg"], 81.0)
        self.assertEqual(result["latest"], 81.0)
        self.assertEqual(len(result["history"]), 3)

    def test_date_range_filter(self):
        _make_record(self.user, self.today - timedelta(days=10), self.mt, 75.0)
        _make_record(self.user, self.today - timedelta(days=5), self.mt, 78.0)
        _make_record(self.user, self.today, self.mt, 80.0)

        result = measurement_analytics(
            user=self.user,
            measurement_type_id=self.mt.id,
            date_from=self.today - timedelta(days=6),
            date_to=self.today,
        )

        self.assertEqual(result["count"], 2)
        self.assertEqual(result["min"], 78.0)
        self.assertEqual(result["max"], 80.0)

    def test_empty_range_returns_nulls(self):
        result = measurement_analytics(
            user=self.user,
            measurement_type_id=self.mt.id,
            date_from=self.today - timedelta(days=5),
            date_to=self.today,
        )

        self.assertEqual(result["count"], 0)
        self.assertIsNone(result["min"])
        self.assertIsNone(result["max"])
        self.assertIsNone(result["avg"])
        self.assertIsNone(result["latest"])
        self.assertEqual(result["history"], [])

    def test_does_not_return_other_users_data(self):
        other = Account.objects.create_user(
            username="other", email="other@test.com", password="pass"
        )
        _make_record(other, self.today, self.mt, 999.0)
        _make_record(self.user, self.today, self.mt, 80.0)

        result = measurement_analytics(user=self.user, measurement_type_id=self.mt.id)
        self.assertEqual(result["count"], 1)
        self.assertEqual(result["latest"], 80.0)

    def test_user_owned_type_accessible(self):
        user_mt = MeasurementType.objects.create(
            name="custom_metric", unit="units", category="body", owner=self.user
        )
        _make_record(self.user, self.today, user_mt, 42.0)

        result = measurement_analytics(user=self.user, measurement_type_id=user_mt.id)
        self.assertEqual(result["count"], 1)
        self.assertEqual(result["latest"], 42.0)

    def test_other_users_type_returns_404(self):
        other = Account.objects.create_user(
            username="other2", email="other2@test.com", password="pass"
        )
        other_mt = MeasurementType.objects.create(
            name="private_metric", unit="x", category="body", owner=other
        )

        from django.http import Http404
        with self.assertRaises(Http404):
            measurement_analytics(user=self.user, measurement_type_id=other_mt.id)

    def test_history_ordered_by_date_asc(self):
        _make_record(self.user, self.today - timedelta(days=2), self.mt, 80.0)
        _make_record(self.user, self.today, self.mt, 82.0)
        _make_record(self.user, self.today - timedelta(days=1), self.mt, 81.0)

        result = measurement_analytics(user=self.user, measurement_type_id=self.mt.id)
        dates = [entry["date"] for entry in result["history"]]
        self.assertEqual(dates, sorted(dates))


class DailyMetricsAnalyticsViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="u", email="u@test.com", password="pass"
        )
        self.client.force_authenticate(user=self.user)
        self.mt = MeasurementType.objects.create(
            name="weight", unit="kg", category="body"
        )
        self.today = date.today()
        self.url = reverse("daily-metrics-analytics")

    def test_basic_response(self):
        _make_record(self.user, self.today, self.mt, 80.0)

        response = self.client.get(self.url, {"measurement_type_id": self.mt.id})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.data
        self.assertEqual(data["measurement_type_id"], self.mt.id)
        self.assertEqual(data["unit"], "kg")
        self.assertEqual(data["count"], 1)
        self.assertEqual(data["latest"], 80.0)
        self.assertEqual(len(data["history"]), 1)

    def test_missing_measurement_type_id_returns_400(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_invalid_measurement_type_id_returns_400(self):
        response = self.client.get(self.url, {"measurement_type_id": "abc"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("measurement_type_id", response.data)

    def test_invalid_date_format_returns_400(self):
        response = self.client.get(
            self.url,
            {"measurement_type_id": self.mt.id, "date_from": "not-a-date"},
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_date_range_param(self):
        _make_record(self.user, self.today - timedelta(days=40), self.mt, 75.0)
        _make_record(self.user, self.today, self.mt, 80.0)

        response = self.client.get(
            self.url,
            {
                "measurement_type_id": self.mt.id,
                "date_from": str(self.today - timedelta(days=10)),
                "date_to": str(self.today),
            },
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)

    def test_unauthenticated_returns_401(self):
        self.client.force_authenticate(user=None)
        response = self.client.get(self.url, {"measurement_type_id": self.mt.id})
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_nonexistent_type_returns_404(self):
        response = self.client.get(self.url, {"measurement_type_id": 99999})
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
