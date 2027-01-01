from datetime import date

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
from DailyMetrics.models import DailyMetricsRecord, MeasurementType, MeasurementValue


class DailyMetricsLatestViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@test.com", password="pass")
        self.client.force_authenticate(user=self.user)
        self.weight = MeasurementType.objects.create(name="test_weight", unit="kg", category="body")
        self.waist = MeasurementType.objects.create(name="test_waist", unit="cm", category="body")
        self.url = reverse("daily-metrics-latest")

    def _record(self, user, day, measurement_type, value):
        record, _ = DailyMetricsRecord.objects.get_or_create(user=user, date=day)
        MeasurementValue.objects.create(record=record, measurement_type=measurement_type, value=value)

    def _get(self, before="2026-12-31"):
        response = self.client.get(self.url, {"before": before})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        return {item["name"]: (item["value"], item["date"]) for item in response.data}

    def test_returns_last_value_of_each_type(self):
        self._record(self.user, date(2026, 12, 20), self.weight, 80.0)
        self._record(self.user, date(2026, 12, 28), self.weight, 79.0)
        self._record(self.user, date(2026, 12, 5), self.waist, 81.5)

        self.assertEqual(
            self._get(),
            {"test_weight": (79.0, "2026-12-28"), "test_waist": (81.5, "2026-12-05")},
        )

    def test_leaves_out_the_given_day_and_later_days(self):
        self._record(self.user, date(2026, 12, 20), self.weight, 80.0)
        self._record(self.user, date(2026, 12, 25), self.weight, 79.0)
        self._record(self.user, date(2026, 12, 30), self.weight, 78.0)

        self.assertEqual(self._get(before="2026-12-25"), {"test_weight": (80.0, "2026-12-20")})

    def test_returns_empty_list_without_earlier_values(self):
        self.assertEqual(self._get(), {})

    def test_does_not_return_other_users_values(self):
        other = Account.objects.create_user(username="other", email="other@test.com", password="pass")
        self._record(other, date(2026, 12, 28), self.weight, 99.0)

        self.assertEqual(self._get(), {})

    def test_uses_one_query_for_any_number_of_types(self):
        self._record(self.user, date(2026, 12, 20), self.weight, 80.0)
        self._record(self.user, date(2026, 12, 20), self.waist, 81.5)

        with self.assertNumQueries(1):
            self._get()

    def test_missing_or_invalid_day_returns_400(self):
        for params in ({}, {"before": "not-a-date"}):
            with self.subTest(params=params):
                response = self.client.get(self.url, params)
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn("before", response.data)

    def test_unauthenticated_returns_401(self):
        self.client.force_authenticate(user=None)
        response = self.client.get(self.url, {"before": "2026-12-31"})
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
