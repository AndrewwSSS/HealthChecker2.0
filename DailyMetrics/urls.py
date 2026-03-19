from django.urls import path


from DailyMetrics.views import (
    DailyMetricsGetOrCreateApi,
    DailyMetricsListApi,
    DailyMetricsUpdateApi,
)


urlpatterns = [
    path("daily-metrics/", DailyMetricsListApi.as_view(), name="daily-metrics-list"),
    path("daily-metrics/get-or-create", DailyMetricsGetOrCreateApi.as_view(), name="daily-metrics-get-or-create"),
    path("daily-metrics/update", DailyMetricsUpdateApi.as_view(), name="daily-metrics-update"),
]