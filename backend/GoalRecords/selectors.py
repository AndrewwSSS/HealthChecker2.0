from datetime import date

from django.db.models import Q, QuerySet
from django.utils import timezone

from account.models import Account
from GoalRecords.models import DailyGoalRecord


# Maps goal_type to the annotated field name on a Meal with_totals() queryset
MEAL_GOAL_FIELDS = {
    "calories": "total_calories",
    "carbohydrates": "total_carbohydrates",
    "protein": "total_proteins",
    "fats": "total_fats",
}

# Maps goal_type to the system MeasurementType name used in DailyMetrics
MEASUREMENT_GOAL_TYPES = {
    "water": "water",
    "steps": "steps",
    "weight": "weight",
}


def goal_list(*, user: Account, filters: dict = None) -> QuerySet[DailyGoalRecord]:
    qs = DailyGoalRecord.objects.filter(user=user)

    if filters is None:
        return qs

    goal_type = filters.get("goal_type")
    if goal_type:
        qs = qs.filter(goal_type=goal_type)

    is_active = filters.get("is_active")
    if is_active is True:
        today = timezone.now().date()
        qs = qs.filter(Q(end_date__isnull=True) | Q(end_date__gte=today))
    elif is_active is False:
        today = timezone.now().date()
        qs = qs.filter(end_date__lt=today)

    return qs


def goal_statistics(*, user: Account, for_date: date = None) -> dict:
    from DailyMetrics.models import DailyMetricsRecord, MeasurementValue
    from meal.models import Meal

    if for_date is None:
        for_date = timezone.now().date()

    today = timezone.now().date()
    active_goals = DailyGoalRecord.objects.filter(
        user=user,
        start_date__lte=for_date,
    ).filter(Q(end_date__isnull=True) | Q(end_date__gte=for_date))

    # Precompute meal totals for the day (only if needed)
    meal_totals = None
    measurement_values = {}

    results = []
    for goal in active_goals:
        actual = 0.0

        if goal.goal_type in MEAL_GOAL_FIELDS:
            if meal_totals is None:
                meals = Meal.objects.with_totals().filter(user=user, date__date=for_date)
                meal_totals = {
                    "total_calories": sum(m.total_calories or 0 for m in meals),
                    "total_carbohydrates": sum(m.total_carbohydrates or 0 for m in meals),
                    "total_proteins": sum(m.total_proteins or 0 for m in meals),
                    "total_fats": sum(m.total_fats or 0 for m in meals),
                }
            actual = meal_totals.get(MEAL_GOAL_FIELDS[goal.goal_type], 0.0)

        elif goal.goal_type in MEASUREMENT_GOAL_TYPES:
            mt_name = MEASUREMENT_GOAL_TYPES[goal.goal_type]
            if mt_name not in measurement_values:
                try:
                    record = DailyMetricsRecord.objects.get(user=user, date=for_date)
                    mv = MeasurementValue.objects.filter(
                        record=record,
                        measurement_type__name=mt_name,
                    ).filter(
                        Q(measurement_type__owner__isnull=True) | Q(measurement_type__owner=user)
                    ).first()
                    measurement_values[mt_name] = mv.value if mv else 0.0
                except DailyMetricsRecord.DoesNotExist:
                    measurement_values[mt_name] = 0.0
            actual = measurement_values[mt_name]

        target = goal.target_value
        progress = round((actual / target * 100), 1) if target > 0 else 0.0

        results.append({
            "goal_id": goal.id,
            "goal_type": goal.goal_type,
            "goal_name": goal.name,
            "target_value": target,
            "actual_value": round(actual, 2),
            "progress_percent": progress,
        })

    return {"date": for_date, "statistics": results}
