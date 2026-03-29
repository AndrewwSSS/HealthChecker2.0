from django.urls import path

from meal.views import (
    MealAddDishApi,
    MealAddProductApi,
    MealCreateApi,
    MealDeleteApi,
    MealRemoveDishApi,
    MealRemoveProductApi,
    MealsListApi,
    MealUpdateDishApi,
    MealUpdateProductApi,
)

urlpatterns = [
    path("meals/create/", MealCreateApi.as_view(), name="meals-create"),
    path("meals/", MealsListApi.as_view(), name="meals-list"),
    path("meals/<int:meal_id>/", MealDeleteApi.as_view(), name="meal-delete"),
    path("meals/<int:meal_id>/add-product/", MealAddProductApi.as_view(), name="meal-add-product"),
    path("meals/<int:meal_id>/remove-product/<int:product_id>/", MealRemoveProductApi.as_view(), name="meal-remove-product"),
    path("meals/<int:meal_id>/update-product/<int:product_id>/", MealUpdateProductApi.as_view(), name="meal-update-product"),
    path("meals/<int:meal_id>/add-dish/", MealAddDishApi.as_view(), name="meal-add-dish"),
    path("meals/<int:meal_id>/remove-dish/<int:dish_id>/", MealRemoveDishApi.as_view(), name="meal-remove-dish"),
    path("meals/<int:meal_id>/update-dish/<int:dish_id>/", MealUpdateDishApi.as_view(), name="meal-update-dish"),
]
