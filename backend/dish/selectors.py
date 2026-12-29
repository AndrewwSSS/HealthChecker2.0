from django.db.models import Q, QuerySet

from account.models import Account
from dish.models import Dish, Product


def product_list(*, user: Account, filters: dict = None) -> QuerySet[Product]:
    qs = Product.objects.filter(Q(owner=user) | Q(owner__isnull=True) | Q(is_public=True)).order_by("name", "id")

    if not filters:
        return qs

    search = filters.get("search")
    if search:
        qs = qs.filter(name__icontains=search)

    calories_min = filters.get("calories_min")
    if calories_min is not None:
        qs = qs.filter(calories__gte=calories_min)

    calories_max = filters.get("calories_max")
    if calories_max is not None:
        qs = qs.filter(calories__lte=calories_max)

    is_system = filters.get("is_system")
    if is_system is True:
        qs = qs.filter(owner__isnull=True)
    elif is_system is False:
        qs = qs.filter(owner=user)

    return qs


def dish_list(*, user: Account, filters: dict = None) -> QuerySet[Dish]:
    qs = Dish.objects.filter(Q(owner=user) | Q(owner__isnull=True) | Q(is_public=True)).order_by("name", "id")

    if not filters:
        return qs

    search = filters.get("search")
    if search:
        qs = qs.filter(name__icontains=search)

    calories_min = filters.get("calories_min")
    if calories_min is not None:
        qs = qs.filter(calories__gte=calories_min)

    calories_max = filters.get("calories_max")
    if calories_max is not None:
        qs = qs.filter(calories__lte=calories_max)

    is_system = filters.get("is_system")
    if is_system is True:
        qs = qs.filter(owner__isnull=True)
    elif is_system is False:
        qs = qs.filter(owner=user)

    return qs
