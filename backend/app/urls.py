from django.contrib import admin
from django.urls import include, path

from account.views import TokenLoginApi, TokenLogoutApi, TokenRefreshApi

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api-auth/", include("rest_framework.urls")),
    # The refresh token travels in an HTTP-only cookie (see account/views.py).
    path("api/v1/token/", TokenLoginApi.as_view(), name="token_obtain_pair"),
    path("api/v1/token/refresh/", TokenRefreshApi.as_view(), name="token_refresh"),
    path("api/v1/token/logout/", TokenLogoutApi.as_view(), name="token_logout"),
    path("api/v1/", include("account.urls")),
    path("api/v1/", include("dish.urls")),
    path("api/v1/", include("meal.urls")),
    path("api/v1/", include("DailyMetrics.urls")),
    path("api/v1/", include("GoalRecords.urls")),
    path("api/v1/", include("training.urls")),
]
