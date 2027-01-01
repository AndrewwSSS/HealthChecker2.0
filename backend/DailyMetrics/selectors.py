from datetime import date, timedelta

from django.db.models import Avg, Max, Min, Q, QuerySet
from django.shortcuts import get_object_or_404
from django.utils import timezone

from DailyMetrics.models import MeasurementType, MeasurementValue


def measurement_type_list(*, user) -> QuerySet[MeasurementType]:
    return MeasurementType.objects.filter(Q(owner__isnull=True) | Q(owner=user)).order_by("id")


def measurement_latest_values(*, user, before: date) -> QuerySet[MeasurementValue]:
    """The user's last value of each measurement type recorded before the given day."""
    return (
        MeasurementValue.objects.filter(record__user=user, record__date__lt=before)
        .select_related("record", "measurement_type")
        .order_by("measurement_type_id", "-record__date")
        .distinct("measurement_type_id")
    )


def measurement_analytics(*, user, measurement_type_id: int, date_from: date = None, date_to: date = None) -> dict:
    mt = get_object_or_404(
        MeasurementType,
        Q(owner__isnull=True) | Q(owner=user),
        id=measurement_type_id,
    )

    if date_to is None:
        date_to = timezone.localdate()
    if date_from is None:
        date_from = date_to - timedelta(days=30)

    values_qs = (
        MeasurementValue.objects.filter(
            record__user=user,
            measurement_type=mt,
            record__date__gte=date_from,
            record__date__lte=date_to,
        )
        .select_related("record")
        .order_by("record__date")
    )

    agg = values_qs.aggregate(min=Min("value"), max=Max("value"), avg=Avg("value"))
    history = [{"date": mv.record.date, "value": mv.value} for mv in values_qs]
    latest = history[-1]["value"] if history else None

    return {
        "measurement_type_id": mt.id,
        "measurement_type_name": mt.name,
        "unit": mt.unit,
        "date_from": date_from,
        "date_to": date_to,
        "count": len(history),
        "min": agg["min"],
        "max": agg["max"],
        "avg": round(agg["avg"], 2) if agg["avg"] is not None else None,
        "latest": latest,
        "history": history,
    }
