from django.contrib import admin
from django.urls import include, path
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api-auth/", include("rest_framework.urls")),
    path("api/v1/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/v1/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("api/v1/", include("account.urls")),
    path("api/v1/", include("dish.urls")),
    path("api/v1/", include("meal.urls")),
    path("api/v1/", include("DailyMetrics.urls")),
    path("api/v1/", include("GoalRecords.urls")),
    path("api/v1/", include("training.urls")),
]
