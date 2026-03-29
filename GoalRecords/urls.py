from django.urls import path

from GoalRecords.views import GoalDetailApi, GoalListCreateApi, GoalStatisticsApi

urlpatterns = [
    path("goals/", GoalListCreateApi.as_view(), name="goals-list-create"),
    path("goals/statistics/", GoalStatisticsApi.as_view(), name="goals-statistics"),
    path("goals/<int:goal_id>/", GoalDetailApi.as_view(), name="goal-detail"),
]
