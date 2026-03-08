from django.urls import path


from DailyMetrics.views import (
    DailyMetricsGetApi,
    DailyMetricsListApi,
    DailyMetricsUpdateApi,
)


urlpatterns = [
    # path("daily-metrics", DailyMetricsUpdateApi.as_view(), name="daily-metrics-update"),
    path("daily-metrics/", DailyMetricsListApi.as_view(), name="daily-metrics-list"),
    path("daily-metrics/get", DailyMetricsGetApi.as_view(), name="daily-metrics-get"),
    path("daily-metrics/update", DailyMetricsUpdateApi.as_view(), name="daily-metrics-update"),
]