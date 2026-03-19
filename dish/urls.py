from rest_framework.routers import DefaultRouter

from dish.views import DishViewSet

router = DefaultRouter()
router.register("dishes", DishViewSet, basename="dish")
urlpatterns = router.urls
