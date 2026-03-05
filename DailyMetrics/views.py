from datetime import datetime

from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.pagination import LimitOffsetPagination
from rest_framework.views import APIView

from DailyMetrics.models import DailyMetricsRecord
from DailyMetrics.services import daily_metrics_update
from common.mixins import ApiAuthMixin
from common.pagination import get_paginated_response


class DailyMetricsGetApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        date = serializers.DateField(
            required=False,
            default=lambda: timezone.now().date(),
            # input_formats=["%Y-%m-%d"],
        )

    class OutputSerializer(serializers.Serializer):
        date = serializers.DateField()
        watter = serializers.IntegerField()
        steps = serializers.IntegerField()

    def get(self, request):
        input_serializer = self.InputSerializer(data=request.query_params)
        input_serializer.is_valid(raise_exception=True)

        record, created = DailyMetricsRecord.objects.get_or_create(
            user=request.user, date=input_serializer.validated_data.get("date")
        )

        serializer = self.OutputSerializer(record)
        return Response(serializer.data)


class DailyMetricsUpdateApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        watter = serializers.IntegerField(required=False)
        steps = serializers.IntegerField(required=False)
        weight = serializers.FloatField(required=False, min_value=10)

    def put(self, request):
        date_serializer = DailyMetricsGetApi.InputSerializer(data=request.data)
        input_serializer = self.InputSerializer(data=request.data)

        date_serializer.is_valid(raise_exception=True)
        input_serializer.is_valid(raise_exception=True)

        record = daily_metrics_update(
            date=date_serializer.validated_data.get("date"),
            user=request.user,
            data=input_serializer.validated_data
        )

        output_serializer = DailyMetricsGetApi.OutputSerializer(record)
        return Response(output_serializer.data, status=status.HTTP_200_OK)


class DailyMetricsListApi(ApiAuthMixin, APIView):
    class Pagination(LimitOffsetPagination):
        default_limit = 10
        max_limit = 100

    def get(self, request):
        today = datetime.now().date()
        records = DailyMetricsRecord.objects.filter(
            user=request.user,
            date__year=today.year,
            date__month=today.month,
        ).order_by("-date")

        return get_paginated_response(
            pagination_class=self.Pagination,
            serializer_class=DailyMetricsGetApi.OutputSerializer,
            queryset=records,
            request=request,
            view=self,
        )
