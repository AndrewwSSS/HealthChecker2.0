from django.db.models import Q, QuerySet
from django.utils import timezone

from account.models import Account
from GoalRecords.models import DailyGoalRecord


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
