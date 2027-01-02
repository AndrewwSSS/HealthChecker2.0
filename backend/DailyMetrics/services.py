from datetime import date

from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import ValidationError

from DailyMetrics.models import DailyMetricsRecord, MeasurementType, MeasurementValue


@transaction.atomic
def daily_metrics_update(*, date: date, user, data: dict) -> DailyMetricsRecord:
    record, _ = DailyMetricsRecord.objects.get_or_create(user=user, date=date)
    measurement_values_save(record=record, data=data)
    return record


@transaction.atomic
def measurement_values_save(*, record: DailyMetricsRecord, data: dict) -> None:
    """Saves values by measurement name. None deletes the value; names left out keep theirs."""
    for name, value in data.items():
        measurement_type = MeasurementType.objects.filter(
            Q(owner__isnull=True) | Q(owner=record.user), name=name
        ).first()
        if measurement_type is None:
            raise ValidationError(f"Measurement type '{name}' not found.")
        if value is None:
            MeasurementValue.objects.filter(record=record, measurement_type=measurement_type).delete()
            continue
        MeasurementValue.objects.update_or_create(
            record=record,
            measurement_type=measurement_type,
            defaults={"value": value},
        )


def measurement_type_create(*, user, name: str, unit: str, category: str, description: str = "") -> MeasurementType:
    if MeasurementType.objects.filter(owner__isnull=True, name=name).exists():
        raise ValidationError(f"'{name}' is already a system measurement type.")
    if MeasurementType.objects.filter(owner=user, name=name).exists():
        raise ValidationError({"name": ["You already have a measurement type with this name."]})
    return MeasurementType.objects.create(
        owner=user, name=name, unit=unit, category=category, description=description
    )


def measurement_type_update(*, measurement_type: MeasurementType, name: str = None, unit: str = None, category: str = None, description: str = None) -> MeasurementType:
    if name is not None and name != measurement_type.name:
        if MeasurementType.objects.filter(owner__isnull=True, name=name).exists():
            raise ValidationError(f"'{name}' is already a system measurement type.")
        if MeasurementType.objects.filter(owner=measurement_type.owner, name=name).exists():
            raise ValidationError({"name": ["You already have a measurement type with this name."]})
        measurement_type.name = name
    if unit is not None:
        measurement_type.unit = unit
    if category is not None:
        measurement_type.category = category
    if description is not None:
        measurement_type.description = description
    measurement_type.save()
    return measurement_type


def measurement_type_delete(*, measurement_type_id: int, user) -> None:
    mt = get_object_or_404(MeasurementType, id=measurement_type_id, owner=user)
    mt.delete()
