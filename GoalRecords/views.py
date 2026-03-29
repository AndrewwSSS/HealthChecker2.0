from rest_framework import serializers, status
from rest_framework.pagination import LimitOffsetPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from common.mixins import ApiAuthMixin
from common.pagination import get_paginated_response
from GoalRecords.models import DailyGoalRecord
from GoalRecords.selectors import goal_list, goal_statistics
from GoalRecords.serializers import GoalInputSerializer, GoalOutputSerializer
from GoalRecords.services import goal_create, goal_delete, goal_get_or_404, goal_update


class GoalListCreateApi(ApiAuthMixin, APIView):
    class Pagination(LimitOffsetPagination):
        default_limit = 50

    def get(self, request) -> Response:
        filters = {
            k: v
            for k, v in {
                "goal_type": request.query_params.get("goal_type"),
                "is_active": request.query_params.get("is_active"),
            }.items()
            if v is not None
        }
        if "is_active" in filters:
            filters["is_active"] = filters["is_active"].lower() == "true"

        goals = goal_list(user=request.user, filters=filters or None)

        return get_paginated_response(
            pagination_class=self.Pagination,
            serializer_class=GoalOutputSerializer,
            queryset=goals,
            request=request,
            view=self,
        )

    def post(self, request) -> Response:
        serializer = GoalInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        goal = goal_create(user=request.user, **serializer.validated_data)
        return Response(GoalOutputSerializer(goal).data, status=status.HTTP_201_CREATED)


class GoalDetailApi(ApiAuthMixin, APIView):
    def _get_goal(self, goal_id: int, user) -> DailyGoalRecord:
        from django.shortcuts import get_object_or_404
        return get_object_or_404(DailyGoalRecord, id=goal_id, user=user)

    def get(self, request, goal_id: int) -> Response:
        goal = self._get_goal(goal_id, request.user)
        return Response(GoalOutputSerializer(goal).data)

    def put(self, request, goal_id: int) -> Response:
        goal = self._get_goal(goal_id, request.user)
        serializer = GoalInputSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        goal = goal_update(goal=goal, data=serializer.validated_data)
        return Response(GoalOutputSerializer(goal).data)

    def delete(self, request, goal_id: int) -> Response:
        goal_delete(goal_id=goal_id, user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class GoalStatisticsApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        date = serializers.DateField(required=False)

    def get(self, request) -> Response:
        serializer = self.InputSerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        for_date = serializer.validated_data.get("date")
        data = goal_statistics(user=request.user, for_date=for_date)
        return Response(data)
