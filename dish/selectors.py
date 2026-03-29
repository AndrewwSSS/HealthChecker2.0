from django.db.models import Q, QuerySet

from account.models import Account
from dish.models import Dish, Product


def product_list(*, user: Account) -> QuerySet[Product]:
    return Product.objects.filter(
        Q(owner=user) | Q(owner__isnull=True) | Q(is_public=True)
    )


def dish_list(*, user: Account) -> QuerySet[Dish]:
    return Dish.objects.filter(
        Q(owner=user) | Q(owner__isnull=True) | Q(is_public=True)
    )
