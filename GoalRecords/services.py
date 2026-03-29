from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from account.models import Account
from common.services import model_update
from GoalRecords.models import DailyGoalRecord


def _active_goals_qs(user: Account, goal_type: str, exclude_id: int = None):
    today = timezone.now().date()
    qs = DailyGoalRecord.objects.filter(
        user=user,
        goal_type=goal_type,
    ).filter(Q(end_date__isnull=True) | Q(end_date__gte=today))
    if exclude_id:
        qs = qs.exclude(id=exclude_id)
    return qs


def goal_create(
    *,
    user: Account,
    goal_type: str,
    target_value: float,
    name: str = None,
    start_date,
    end_date=None,
) -> DailyGoalRecord:
    today = timezone.now().date()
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
        name=name,
        start_date=start_date,
        end_date=end_date,
    )


def goal_update(*, goal: DailyGoalRecord, data: dict) -> DailyGoalRecord:
    today = timezone.now().date()
    new_end_date = data.get("end_date", goal.end_date)
    new_goal_type = data.get("goal_type", goal.goal_type)
    is_still_active = new_end_date is None or new_end_date >= today

    if is_still_active and _active_goals_qs(
        user=goal.user, goal_type=new_goal_type, exclude_id=goal.id
    ).exists():
        raise ValidationError("An active goal of this type already exists.")

    fields = ["name", "target_value", "start_date", "end_date", "goal_type"]
    goal, _ = model_update(instance=goal, fields=fields, data=data)
    return goal


def goal_delete(*, goal_id: int, user: Account) -> None:
    goal = get_object_or_404(DailyGoalRecord, id=goal_id, user=user)
    goal.delete()


def goal_get_or_404(goal_id: int) -> DailyGoalRecord:
    return get_object_or_404(DailyGoalRecord, id=goal_id)
