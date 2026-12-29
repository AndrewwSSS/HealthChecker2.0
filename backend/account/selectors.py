from typing import Optional

from django.shortcuts import get_object_or_404
from django.db.models import QuerySet

from account.filters import BaseAccountFilter
from account.models import Account


def user_list(*, filters=None) -> QuerySet[Account]:
    filters = filters or {}

    qs = Account.objects.order_by("id")

    return BaseAccountFilter(filters, qs).qs


def user_get(user_id) -> Optional[Account]:
    user = get_object_or_404(Account, id=user_id)

    return user
