from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from django.utils import timezone
from account.models import Account
from DailyMetrics.models import DailyMetricsRecord


class DailyMetricsViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com",
            password="password123"
        )
        self.client.force_authenticate(user=self.user)

    def test_get_daily_metrics(self):
        url = reverse("daily-metrics-get-or-create")
        response = self.client.post(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(DailyMetricsRecord.objects.count(), 1)

    def test_update_daily_metrics(self):
        url = reverse("daily-metrics-update")
        data = {"watter": 2000, "steps": 10000}
        response = self.client.post(url, data, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        record = DailyMetricsRecord.objects.get(user=self.user)
        self.assertEqual(record.watter, 2000)
        self.assertEqual(record.steps, 10000)

    def test_list_daily_metrics(self):
        date = timezone.now().date()
        DailyMetricsRecord.objects.create(user=self.user, date=date)
        url = reverse("daily-metrics-list")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("results", response.data)
        self.assertEqual(len(response.data["results"]), 1)
