from datetime import date

from django.db.models import Q, QuerySet
from django.utils import timezone

from account.models import Account
from DailyMetrics.models import MeasurementValue
from GoalRecords.models import DailyGoalRecord
from meal.models import Meal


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
    qs = DailyGoalRecord.objects.filter(user=user).order_by("id")

    if filters is None:
        return qs

    goal_type = filters.get("goal_type")
    if goal_type:
        qs = qs.filter(goal_type=goal_type)

    is_active = filters.get("is_active")
    today = timezone.localdate()
    if is_active is True:
        qs = qs.filter(Q(end_date__isnull=True) | Q(end_date__gte=today))
    elif is_active is False:
        qs = qs.filter(end_date__lt=today)

    return qs


class GoalStatus:
    IN_PROGRESS = "in_progress"
    ACHIEVED = "achieved"
    WITHIN_LIMIT = "within_limit"
    OVER_LIMIT = "over_limit"
    NO_DATA = "no_data"


def goal_progress(
    *, direction: str, actual: float | None, target: float, start_value: float | None
) -> tuple[float, str]:
    """Progress in percent (0 or more, can pass 100) and a status for one goal.

    - increase: actual / target, achieved at or above the target.
    - decrease: share of the way from start_value down to the target,
      achieved at or below the target.
    - limit: share of the limit used; within or over the limit, never "achieved",
      because the day can still go over.
    """
    if actual is None:
        return 0.0, GoalStatus.NO_DATA

    Direction = DailyGoalRecord.Direction

    if direction == Direction.DECREASE:
        total = (start_value or 0) - target
        percent = (start_value - actual) / total * 100 if total > 0 else 0.0
        status = GoalStatus.ACHIEVED if actual <= target else GoalStatus.IN_PROGRESS
    elif direction == Direction.LIMIT:
        if target > 0:
            percent = actual / target * 100
        else:
            percent = 0.0 if actual <= 0 else 100.0
        status = GoalStatus.WITHIN_LIMIT if actual <= target else GoalStatus.OVER_LIMIT
    else:
        percent = actual / target * 100 if target > 0 else 0.0
        status = GoalStatus.ACHIEVED if actual >= target else GoalStatus.IN_PROGRESS

    return round(max(percent, 0.0), 1), status


def _measurement_value(*, user: Account, name: str, for_date: date) -> float | None:
    """The user's value of a measurement type on a day.

    Weight carries over: if nothing was recorded that day, the latest earlier
    value is used. Steps and water count per day, so a missing day is 0.
    """
    values = MeasurementValue.objects.filter(
        record__user=user,
        measurement_type__name=name,
    ).filter(Q(measurement_type__owner__isnull=True) | Q(measurement_type__owner=user))

    if name == "weight":
        latest = (
            values.filter(record__date__lte=for_date)
            .order_by("-record__date")
            .values_list("value", flat=True)
            .first()
        )
        return latest

    value = values.filter(record__date=for_date).values_list("value", flat=True).first()
    return value if value is not None else 0.0


def goal_statistics(*, user: Account, for_date: date = None) -> dict:
    if for_date is None:
        for_date = timezone.localdate()

    active_goals = DailyGoalRecord.objects.filter(
        user=user,
        start_date__lte=for_date,
    ).filter(Q(end_date__isnull=True) | Q(end_date__gte=for_date))

    # Loaded once, only when a goal needs them.
    meal_totals = None
    measurement_values = {}

    results = []
    for goal in active_goals:
        actual = 0.0

        if goal.goal_type in MEAL_GOAL_FIELDS:
            if meal_totals is None:
                # AI photo estimates are added to the items, as the frontend does (utils/nutrition.js).
                meals = Meal.objects.with_totals().filter(user=user, date__date=for_date)
                meal_totals = {
                    "total_calories": sum(m.total_calories + (m.ai_calories or 0) for m in meals),
                    "total_carbohydrates": sum(m.total_carbohydrates + (m.ai_carbohydrates or 0) for m in meals),
                    "total_proteins": sum(m.total_proteins + (m.ai_proteins or 0) for m in meals),
                    "total_fats": sum(m.total_fats + (m.ai_fats or 0) for m in meals),
                }
            actual = meal_totals.get(MEAL_GOAL_FIELDS[goal.goal_type], 0.0)

        elif goal.goal_type in MEASUREMENT_GOAL_TYPES:
            mt_name = MEASUREMENT_GOAL_TYPES[goal.goal_type]
            if mt_name not in measurement_values:
                measurement_values[mt_name] = _measurement_value(
                    user=user, name=mt_name, for_date=for_date
                )
            actual = measurement_values[mt_name]

        progress, goal_status = goal_progress(
            direction=goal.direction,
            actual=actual,
            target=goal.target_value,
            start_value=goal.start_value,
        )

        results.append({
            "goal_id": goal.id,
            "goal_type": goal.goal_type,
            "goal_name": goal.name,
            "direction": goal.direction,
            "target_value": goal.target_value,
            "start_value": goal.start_value,
            "actual_value": round(actual, 2) if actual is not None else None,
            "progress_percent": progress,
            "status": goal_status,
        })

    return {"date": for_date, "statistics": results}
