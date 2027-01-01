from django.urls import path

from DailyMetrics.views import (
    DailyMetricsAnalyticsApi,
    DailyMetricsGetOrCreateApi,
    DailyMetricsLatestApi,
    DailyMetricsListApi,
    DailyMetricsUpdateApi,
    MeasurementTypeDetailApi,
    MeasurementTypeListCreateApi,
)


urlpatterns = [
    path("daily-metrics/", DailyMetricsListApi.as_view(), name="daily-metrics-list"),
    path("daily-metrics/analytics/", DailyMetricsAnalyticsApi.as_view(), name="daily-metrics-analytics"),
    path("daily-metrics/latest/", DailyMetricsLatestApi.as_view(), name="daily-metrics-latest"),
    path("daily-metrics/get-or-create", DailyMetricsGetOrCreateApi.as_view(), name="daily-metrics-get-or-create"),
    path("daily-metrics/update", DailyMetricsUpdateApi.as_view(), name="daily-metrics-update"),
    path("measurement-types/", MeasurementTypeListCreateApi.as_view(), name="measurement-type-list-create"),
    path("measurement-types/<int:measurement_type_id>/", MeasurementTypeDetailApi.as_view(), name="measurement-type-detail"),
]
