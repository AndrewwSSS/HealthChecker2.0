from django.db.models import QuerySet, Sum, F

from meal.models import Meal


def meal_totals_queryset(meal_qs: QuerySet[Meal]) -> QuerySet[Meal]:
    return meal_qs.annotate(
        total_calories=Sum(F("dishes__calories") * F("mealdish__grams") / 100),
        total_protein=Sum(F("dishes__proteins") * F("mealdish__grams") / 100),
        total_carbs=Sum(F("dishes__carbohydrates") * F("mealdish__grams") / 100),
        total_fat=Sum(F("dishes__fats") * F("mealdish__grams") / 100),
    )
