from datetime import datetime

from django.db import transaction
from django.db.models import QuerySet
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import ValidationError

from dish.models import Dish, Product
from meal.models import Meal, MealDish, MealProduct, MealType, SavedMeal, SavedMealDish, SavedMealProduct


def meal_create(*, user, date, meal_type: str = MealType.SNACK) -> Meal:
    if meal_type != MealType.SNACK:
        day = date.date() if isinstance(date, datetime) else date
        if Meal.objects.filter(user=user, meal_type=meal_type, date__date=day).exists():
            raise ValidationError(
                f"A {meal_type} meal already exists for this date."
            )
    return Meal.objects.create(user=user, date=date, meal_type=meal_type)


def meal_totals_queryset(meal_qs: QuerySet[Meal]) -> QuerySet[Meal]:
    return meal_qs.with_totals().prefetch_related(
        "mealproduct_set__product",
        "mealdish_set__dish",
    )


def meal_delete(meal_id: int) -> None:
    meal = get_object_or_404(Meal, id=meal_id)
    meal.delete()


def meal_add_product(meal_id: int, product_id: int, grams: int) -> None:
    meal = get_object_or_404(Meal, id=meal_id)
    product = get_object_or_404(Product, id=product_id)
    MealProduct.objects.create(
        meal=meal,
        product=product,
        grams=grams,
        name_snapshot=product.name,
        calories_snapshot=product.calories,
        proteins_snapshot=product.proteins,
        fats_snapshot=product.fats,
        carbohydrates_snapshot=product.carbohydrates,
    )


def meal_remove_product(meal_id: int, product_id: int) -> None:
    meal_product = get_object_or_404(MealProduct, meal_id=meal_id, product_id=product_id)
    meal_product.delete()


def meal_update_product(meal_id: int, product_id: int, grams: int) -> None:
    meal_product = get_object_or_404(MealProduct, meal_id=meal_id, product_id=product_id)
    meal_product.grams = grams
    meal_product.save()


def meal_add_dish(meal_id: int, dish_id: int, grams: int) -> None:
    meal = get_object_or_404(Meal, id=meal_id)
    dish = get_object_or_404(Dish, id=dish_id)
    MealDish.objects.create(
        meal=meal,
        dish=dish,
        grams=grams,
        name_snapshot=dish.name,
        calories_snapshot=dish.calories,
        proteins_snapshot=dish.proteins,
        fats_snapshot=dish.fats,
        carbohydrates_snapshot=dish.carbohydrates,
    )


def meal_remove_dish(meal_id: int, dish_id: int) -> None:
    meal_dish = get_object_or_404(MealDish, meal_id=meal_id, dish_id=dish_id)
    meal_dish.delete()


def meal_update_dish(meal_id: int, dish_id: int, grams: int) -> None:
    meal_dish = get_object_or_404(MealDish, meal_id=meal_id, dish_id=dish_id)
    meal_dish.grams = grams
    meal_dish.save()


@transaction.atomic
def saved_meal_create_from_meal(*, meal: Meal, name: str, user) -> SavedMeal:
    if meal.user_id != user.id:
        raise ValidationError("You can only save your own meals.")

    saved_meal = SavedMeal.objects.create(user=user, name=name)

    SavedMealProduct.objects.bulk_create([
        SavedMealProduct(
            saved_meal=saved_meal,
            product_id=mp.product_id,
            grams=mp.grams,
            name_snapshot=mp.name_snapshot,
            calories_snapshot=mp.calories_snapshot,
            proteins_snapshot=mp.proteins_snapshot,
            fats_snapshot=mp.fats_snapshot,
            carbohydrates_snapshot=mp.carbohydrates_snapshot,
        )
        for mp in MealProduct.objects.filter(meal=meal)
    ])

    SavedMealDish.objects.bulk_create([
        SavedMealDish(
            saved_meal=saved_meal,
            dish_id=md.dish_id,
            grams=md.grams,
            name_snapshot=md.name_snapshot,
            calories_snapshot=md.calories_snapshot,
            proteins_snapshot=md.proteins_snapshot,
            fats_snapshot=md.fats_snapshot,
            carbohydrates_snapshot=md.carbohydrates_snapshot,
        )
        for md in MealDish.objects.filter(meal=meal)
    ])

    return saved_meal


@transaction.atomic
def meal_create_from_saved(*, saved_meal_id: int, date, meal_type: str, user) -> Meal:
    saved_meal = get_object_or_404(SavedMeal, id=saved_meal_id, user=user)
    meal = meal_create(user=user, date=date, meal_type=meal_type)

    MealProduct.objects.bulk_create([
        MealProduct(
            meal=meal,
            product_id=sp.product_id,
            grams=sp.grams,
            name_snapshot=sp.name_snapshot,
            calories_snapshot=sp.calories_snapshot,
            proteins_snapshot=sp.proteins_snapshot,
            fats_snapshot=sp.fats_snapshot,
            carbohydrates_snapshot=sp.carbohydrates_snapshot,
        )
        for sp in saved_meal.saved_products.all()
    ])

    MealDish.objects.bulk_create([
        MealDish(
            meal=meal,
            dish_id=sd.dish_id,
            grams=sd.grams,
            name_snapshot=sd.name_snapshot,
            calories_snapshot=sd.calories_snapshot,
            proteins_snapshot=sd.proteins_snapshot,
            fats_snapshot=sd.fats_snapshot,
            carbohydrates_snapshot=sd.carbohydrates_snapshot,
        )
        for sd in saved_meal.saved_dishes.all()
    ])

    return meal


def saved_meal_delete(*, saved_meal_id: int, user) -> None:
    saved_meal = get_object_or_404(SavedMeal, id=saved_meal_id, user=user)
    saved_meal.delete()


def meal_analyze_photo(*, meal: Meal, photo_bytes: bytes) -> Meal:
    from ai.registry import get_ai_provider
    provider = get_ai_provider()
    suggestion = provider.analyze_meal_photo(photo_bytes=photo_bytes)
    meal.is_ai_calculated = True
    meal.ai_calories = suggestion.calories
    meal.ai_proteins = suggestion.proteins
    meal.ai_fats = suggestion.fats
    meal.ai_carbohydrates = suggestion.carbohydrates
    meal.ai_explanation = suggestion.explanation
    meal.save(update_fields=["is_ai_calculated", "ai_calories", "ai_proteins", "ai_fats", "ai_carbohydrates", "ai_explanation"])
    return meal


def meal_update_ai_nutrition(*, meal: Meal, calories: float = None, proteins: float = None, fats: float = None, carbohydrates: float = None, explanation: str = None) -> Meal:
    if not meal.is_ai_calculated:
        from rest_framework.exceptions import ValidationError
        raise ValidationError("This meal was not calculated by AI.")
    if calories is not None:
        meal.ai_calories = calories
    if proteins is not None:
        meal.ai_proteins = proteins
    if fats is not None:
        meal.ai_fats = fats
    if carbohydrates is not None:
        meal.ai_carbohydrates = carbohydrates
    if explanation is not None:
        meal.ai_explanation = explanation
    meal.save(update_fields=["ai_calories", "ai_proteins", "ai_fats", "ai_carbohydrates", "ai_explanation"])
    return meal
