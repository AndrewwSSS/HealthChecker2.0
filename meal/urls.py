from django.urls import path
from meal.views import (
    MealAddDishApi,
    MealCreateApi,
    MealDeleteApi,
    MealsListApi
)    


urlpatterns = [
    path("meals/create/", MealCreateApi.as_view(), name="meals-create"),
    path("meals/", MealsListApi.as_view(), name="meals-list"),
    path("meals/<int:meal_id>/add-dish/", MealAddDishApi.as_view(), name="meal-add-dish"),
    path("meals/<int:meal_id>/", MealDeleteApi.as_view(), name="meal-delete"),
]
