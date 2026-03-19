from django.db import transaction
from django.shortcuts import get_object_or_404

from account.models import Account
from common.services import model_update
from dish.models import Dish


def dish_create(*, data: dict, user: Account) -> Dish:
    return Dish.objects.create(**data, created_by=user)


@transaction.atomic
def dish_update(*, dish: Dish, data) -> Dish:
    fields = ["name", "description", "calories", "carbohydrates", "proteins", "fats"]
    dish, has_updated = model_update(instance=dish, fields=fields, data=data)

    return dish


def dish_get_or_404(dish_id: int) -> Dish | None:
    return get_object_or_404(Dish, id=dish_id)
