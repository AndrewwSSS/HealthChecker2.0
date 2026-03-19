from django.db.models import QuerySet, Sum, F
from django.shortcuts import get_object_or_404

from dish.models import Dish
from meal.models import Meal, MealDish


def meal_create(*, user, date) -> Meal:
    return Meal.objects.create(user=user, date=date)


def meal_totals_queryset(meal_qs: QuerySet[Meal]) -> QuerySet[Meal]:
    return meal_qs.annotate(
        total_calories=Sum(F("dishes__calories") * F("mealdish__grams") / 100),
        total_protein=Sum(F("dishes__proteins") * F("mealdish__grams") / 100),
        total_carbs=Sum(F("dishes__carbohydrates") * F("mealdish__grams") / 100),
        total_fat=Sum(F("dishes__fats") * F("mealdish__grams") / 100),
    )


def meal_delete(meal_id: int) -> None:
    meal = get_object_or_404(Meal, id=meal_id)
    meal.delete()


def meal_add_dish(meal_id: int, dish_id: int, grams: int) -> None:
    # Ensure that meal and dish exist
    meal = get_object_or_404(Meal, id=meal_id)
    dish = get_object_or_404(Dish, id=dish_id)

    meal.dishes.add(
        dish,
        through_defaults={"grams": grams},
    )


def meal_remove_dish(meal_id: int, dish_id: int) -> None:
    meal_dish = get_object_or_404(
        MealDish, meal_id=meal_id, dish_id=dish_id
    )
    
    meal_dish.delete()


def meal_update_dish(meal_id: int, dish_id: int, grams: int) -> None:
    meal_dish = get_object_or_404(
        MealDish, meal_id=meal_id, dish_id=dish_id
    )

    meal_dish.grams = grams
    meal_dish.save()
