from django.urls import path
from meal.views import (
    MealAddDishApi,
    MealCreateApi,
    MealDeleteApi,
    MealRemoveDishApi,
    MealUpdateDishApi,
    MealsListApi
)

urlpatterns = [
    path("meals/create/", MealCreateApi.as_view(), name="meals-create"),
    path("meals/", MealsListApi.as_view(), name="meals-list"),
    path("meals/<int:meal_id>/", MealDeleteApi.as_view(), name="meal-delete"),
    path(
        "meals/<int:meal_id>/add-dish/", MealAddDishApi.as_view(), name="meal-add-dish"
    ),
    path(
        "meals/<int:meal_id>/remove-dish/<int:dish_id>/",
        MealRemoveDishApi.as_view(),
        name="meal-remove-dish",
    ),
    path(
        "meals/<int:meal_id>/update-dish/<int:dish_id>/",
        MealUpdateDishApi.as_view(),
        name="meal-update-dish"
    ),
]
