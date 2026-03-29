from datetime import date

from django.shortcuts import get_object_or_404

from DailyMetrics.models import DailyMetricsRecord, MeasurementType, MeasurementValue


def daily_metrics_update(*, date: date, user, data: dict) -> DailyMetricsRecord:
    record, _ = DailyMetricsRecord.objects.get_or_create(user=user, date=date)

    for name, value in data.items():
        measurement_type = get_object_or_404(MeasurementType, name=name)
        MeasurementValue.objects.update_or_create(
            record=record,
            measurement_type=measurement_type,
            defaults={"value": value},
        )

    return record
