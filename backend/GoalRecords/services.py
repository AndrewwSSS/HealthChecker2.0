from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from account.models import Account
from common.services import model_update
from GoalRecords.models import DailyGoalRecord


def _active_goals_qs(user: Account, goal_type: str, exclude_id: int = None):
    today = timezone.localdate()
    qs = DailyGoalRecord.objects.filter(
        user=user,
        goal_type=goal_type,
    ).filter(Q(end_date__isnull=True) | Q(end_date__gte=today))
    if exclude_id:
        qs = qs.exclude(id=exclude_id)
    return qs


def _check_direction(*, direction: str, target_value: float, start_value) -> None:
    """A "decrease" goal needs a start value above the target."""
    if direction != DailyGoalRecord.Direction.DECREASE:
        return
    if start_value is None:
        raise ValidationError({"start_value": ["A decrease goal needs a start value."]})
    if start_value <= target_value:
        raise ValidationError(
            {"start_value": ["The start value must be higher than the target."]}
        )


def goal_create(
    *,
    user: Account,
    goal_type: str,
    target_value: float,
    direction: str = DailyGoalRecord.Direction.INCREASE,
    start_value: float = None,
    name: str = None,
    start_date,
    end_date=None,
) -> DailyGoalRecord:
    _check_direction(direction=direction, target_value=target_value, start_value=start_value)

    today = timezone.localdate()
    is_active = end_date is None or end_date >= today

    if is_active and _active_goals_qs(user=user, goal_type=goal_type).exists():
        raise ValidationError(
            f"An active goal of type '{goal_type}' already exists. "
            "End the current goal before creating a new one."
        )

    return DailyGoalRecord.objects.create(
        user=user,
        goal_type=goal_type,
        target_value=target_value,
        direction=direction,
        start_value=start_value,
        name=name,
        start_date=start_date,
        end_date=end_date,
    )


def goal_update(*, goal: DailyGoalRecord, data: dict) -> DailyGoalRecord:
    _check_direction(
        direction=data.get("direction", goal.direction),
        target_value=data.get("target_value", goal.target_value),
        start_value=data.get("start_value", goal.start_value),
    )
    today = timezone.localdate()
    new_end_date = data.get("end_date", goal.end_date)
    new_goal_type = data.get("goal_type", goal.goal_type)
    is_still_active = new_end_date is None or new_end_date >= today

    if is_still_active and _active_goals_qs(
        user=goal.user, goal_type=new_goal_type, exclude_id=goal.id
    ).exists():
        raise ValidationError("An active goal of this type already exists.")

    fields = [
        "name",
        "target_value",
        "start_date",
        "end_date",
        "goal_type",
        "direction",
        "start_value",
    ]
    goal, _ = model_update(instance=goal, fields=fields, data=data)
    return goal


def goal_delete(*, goal_id: int, user: Account) -> None:
    goal = get_object_or_404(DailyGoalRecord, id=goal_id, user=user)
    goal.delete()


def goal_get_or_404(goal_id: int) -> DailyGoalRecord:
    return get_object_or_404(DailyGoalRecord, id=goal_id)
