from django.urls import path

from GoalRecords.views import GoalDetailApi, GoalListCreateApi

urlpatterns = [
    path("goals/", GoalListCreateApi.as_view(), name="goals-list-create"),
    path("goals/<int:goal_id>/", GoalDetailApi.as_view(), name="goal-detail"),
]
