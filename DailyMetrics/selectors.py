from django.db.models import Q, QuerySet

from DailyMetrics.models import MeasurementType


def measurement_type_list(*, user) -> QuerySet[MeasurementType]:
    return MeasurementType.objects.filter(Q(owner__isnull=True) | Q(owner=user))
