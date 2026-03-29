from django.urls import path
from rest_framework.routers import DefaultRouter

from dish.views import DishSuggestNutritionApi, DishViewSet, ProductViewSet

router = DefaultRouter()
router.register("products", ProductViewSet, basename="product")
router.register("dishes", DishViewSet, basename="dish")

urlpatterns = router.urls + [
    path("dishes/<int:dish_id>/suggest-nutrition/", DishSuggestNutritionApi.as_view(), name="dish-suggest-nutrition"),
]
