from django.urls import path
from dish.views import CreateDishApi, DishDeleteApi, DishListApi, DishUpdateApi


urlpatterns = [
    path("dishes/", DishListApi.as_view(), name="dish-list"),
    path("dishes/create/", CreateDishApi.as_view(), name="dish-create"),
    path("dishes/<int:dish_id>/update/", DishUpdateApi.as_view(), name="dish-update"),
    path("dishes/<int:dish_id>/", DishDeleteApi.as_view(), name="dish-delete"),
]