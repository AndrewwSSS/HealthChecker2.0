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
    SavedMealDetailApi,
    SavedMealListCreateApi,
    SavedMealLoadApi,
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
    path("saved-meals/", SavedMealListCreateApi.as_view(), name="saved-meals-list-create"),
    path("saved-meals/<int:saved_meal_id>/", SavedMealDetailApi.as_view(), name="saved-meal-detail"),
    path("saved-meals/<int:saved_meal_id>/load/", SavedMealLoadApi.as_view(), name="saved-meal-load"),
]
