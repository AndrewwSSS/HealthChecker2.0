from datetime import date

from common.services import model_update
from DailyMetrics.models import DailyMetricsRecord


def daily_metrics_update(*, date: date, user, data) -> DailyMetricsRecord:
    # todo: optimize to one query if not created before instead of get_or_create + update
    
    record, created = DailyMetricsRecord.objects.get_or_create(
        user=user,
        date=date,
        defaults=data
    )

    updatable_fields = [
        "watter",
        "steps",
    ]

    record, has_updated = model_update(
        instance=record, fields=updatable_fields, data=data
    )

    return record
