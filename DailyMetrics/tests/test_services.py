from django.test import TestCase
from django.utils import timezone

from account.models import Account
from DailyMetrics.models import DailyMetricsRecord, MeasurementType, MeasurementValue
from DailyMetrics.services import daily_metrics_update


class DailyMetricsServiceTests(TestCase):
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
        self.steps_type = MeasurementType.objects.create(
            name="steps",
            unit="steps",
            category=MeasurementType.ACTIVITY,
        )

    def test_daily_metrics_update_create(self):
        date = timezone.now().date()
        record = daily_metrics_update(
            date=date,
            user=self.user,
            data={"water": 2000, "steps": 10000},
        )
        self.assertEqual(DailyMetricsRecord.objects.count(), 1)
        self.assertEqual(
            MeasurementValue.objects.get(record=record, measurement_type=self.water_type).value,
            2000,
        )
        self.assertEqual(
            MeasurementValue.objects.get(record=record, measurement_type=self.steps_type).value,
            10000,
        )

    def test_daily_metrics_update_existing(self):
        date = timezone.now().date()
        record = DailyMetricsRecord.objects.create(user=self.user, date=date)
        MeasurementValue.objects.create(record=record, measurement_type=self.water_type, value=1000)

        updated_record = daily_metrics_update(
            date=date,
            user=self.user,
            data={"water": 2000},
        )
        self.assertEqual(DailyMetricsRecord.objects.count(), 1)
        self.assertEqual(
            MeasurementValue.objects.get(record=updated_record, measurement_type=self.water_type).value,
            2000,
        )
