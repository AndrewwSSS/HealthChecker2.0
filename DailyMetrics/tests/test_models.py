from django.test import TestCase
from django.utils import timezone
from django.db import IntegrityError

from account.models import Account
from DailyMetrics.models import DailyMetricsRecord


class DailyMetricsModelTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com"
        )

    def test_record_creation(self):
        record = DailyMetricsRecord.objects.create(
            user=self.user,
            date=timezone.now().date(),
            watter=2000,
            steps=10000
        )
        self.assertEqual(record.user, self.user)
        self.assertEqual(record.watter, 2000)
        self.assertEqual(record.steps, 10000)

    def test_unique_record_per_date_user(self):
        date = timezone.now().date()
        DailyMetricsRecord.objects.create(user=self.user, date=date)

        with self.assertRaises(IntegrityError):
            DailyMetricsRecord.objects.create(user=self.user, date=date)
