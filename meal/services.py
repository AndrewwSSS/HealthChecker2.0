from django.db.models import QuerySet
from django.shortcuts import get_object_or_404

from dish.models import Dish, Product
from meal.models import Meal, MealDish, MealProduct


def meal_create(*, user, date) -> Meal:
    return Meal.objects.create(user=user, date=date)


def meal_totals_queryset(meal_qs: QuerySet[Meal]) -> QuerySet[Meal]:
    return meal_qs.with_totals()


def meal_delete(meal_id: int) -> None:
    meal = get_object_or_404(Meal, id=meal_id)
    meal.delete()


def meal_add_product(meal_id: int, product_id: int, grams: int) -> None:
    meal = get_object_or_404(Meal, id=meal_id)
    product = get_object_or_404(Product, id=product_id)
    meal.products.add(product, through_defaults={"grams": grams})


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
    meal.dishes.add(dish, through_defaults={"grams": grams})


def meal_remove_dish(meal_id: int, dish_id: int) -> None:
    meal_dish = get_object_or_404(MealDish, meal_id=meal_id, dish_id=dish_id)
    meal_dish.delete()


def meal_update_dish(meal_id: int, dish_id: int, grams: int) -> None:
    meal_dish = get_object_or_404(MealDish, meal_id=meal_id, dish_id=dish_id)
    meal_dish.grams = grams
    meal_dish.save()
