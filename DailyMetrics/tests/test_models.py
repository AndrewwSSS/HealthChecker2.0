from django.db import IntegrityError
from django.test import TestCase
from django.utils import timezone

from account.models import Account
from DailyMetrics.models import DailyMetricsRecord, MeasurementType, MeasurementValue


class DailyMetricsModelTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com"
        )
        self.water_type = MeasurementType.objects.create(
            name="water",
            unit="ml",
            category=MeasurementType.NUTRITION,
        )

    def test_record_creation(self):
        record = DailyMetricsRecord.objects.create(
            user=self.user,
            date=timezone.now().date(),
        )
        self.assertEqual(record.user, self.user)

    def test_measurement_value_creation(self):
        record = DailyMetricsRecord.objects.create(
            user=self.user,
            date=timezone.now().date(),
        )
        mv = MeasurementValue.objects.create(
            record=record,
            measurement_type=self.water_type,
            value=2000,
        )
        self.assertEqual(mv.value, 2000)
        self.assertEqual(record.values.count(), 1)

    def test_unique_record_per_date_user(self):
        date = timezone.now().date()
        DailyMetricsRecord.objects.create(user=self.user, date=date)
        with self.assertRaises(IntegrityError):
            DailyMetricsRecord.objects.create(user=self.user, date=date)
