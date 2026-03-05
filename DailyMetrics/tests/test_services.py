from django.test import TestCase
from django.utils import timezone
from account.models import Account
from DailyMetrics.models import DailyMetricsRecord
from DailyMetrics.services import daily_metrics_update


class DailyMetricsServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com"
        )

    def test_daily_metrics_update_create(self):
        date = timezone.now().date()
        record = daily_metrics_update(
            date=date,
            user=self.user,
            data={"watter": 2000, "steps": 10000}
        )
        self.assertEqual(record.watter, 2000)
        self.assertEqual(record.steps, 10000)
        self.assertEqual(DailyMetricsRecord.objects.count(), 1)

    def test_daily_metrics_update_existing(self):
        date = timezone.now().date()
        DailyMetricsRecord.objects.create(user=self.user, date=date, watter=1000, steps=5000)
        
        record = daily_metrics_update(
            date=date,
            user=self.user,
            data={"watter": 2000, "steps": 10000}
        )
        self.assertEqual(record.watter, 2000)
        self.assertEqual(record.steps, 10000)
        self.assertEqual(DailyMetricsRecord.objects.count(), 1)
