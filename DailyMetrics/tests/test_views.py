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
