from django.db.models import QuerySet
from django.utils import timezone

from meal.models import Meal, SavedMeal


def meal_list(*, user, filters: dict = None) -> QuerySet[Meal]:
    now = timezone.localdate()
    qs = Meal.objects.filter(user=user).order_by("date", "id")

    if not filters:
        return qs.filter(date__year=now.year, date__month=now.month)

    date_from = filters.get("date_from")
    date_to = filters.get("date_to")
    meal_type = filters.get("meal_type")

    if date_from:
        qs = qs.filter(date__date__gte=date_from)
    if date_to:
        qs = qs.filter(date__date__lte=date_to)
    if meal_type:
        qs = qs.filter(meal_type=meal_type)

    # Default to current month if no date filters provided
    if not date_from and not date_to:
        qs = qs.filter(date__year=now.year, date__month=now.month)

    return qs


def saved_meal_list(*, user) -> QuerySet[SavedMeal]:
    return SavedMeal.objects.filter(user=user).prefetch_related(
        "saved_products__product",
        "saved_dishes__dish",
    ).order_by("name", "id")
