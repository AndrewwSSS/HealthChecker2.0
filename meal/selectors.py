from datetime import datetime

from django.db.models import QuerySet

from meal.models import Meal, SavedMeal


def meal_list(*, user) -> QuerySet[Meal]:
    return Meal.objects.filter(
        user=user,
        date__date__month=datetime.now().month,
        date__date__year=datetime.now().year,
    )


def saved_meal_list(*, user) -> QuerySet[SavedMeal]:
    return SavedMeal.objects.filter(user=user)
