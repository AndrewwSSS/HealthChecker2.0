from rest_framework.routers import DefaultRouter

from dish.views import DishViewSet, ProductViewSet

router = DefaultRouter()
router.register("products", ProductViewSet, basename="product")
router.register("dishes", DishViewSet, basename="dish")
urlpatterns = router.urls
