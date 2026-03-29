from datetime import date, datetime

from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.pagination import LimitOffsetPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from common.mixins import ApiAuthMixin
from common.pagination import get_paginated_response
from DailyMetrics.models import DailyMetricsRecord, MeasurementType
from DailyMetrics.selectors import measurement_analytics, measurement_type_list
from DailyMetrics.serializers import DailyMetricsRecordReadSerializer, DailyMetricsSerializer
from DailyMetrics.services import (
    measurement_type_create,
    measurement_type_delete,
    measurement_type_update,
)


class DailyMetricsGetOrCreateApi(ApiAuthMixin, APIView):
    def post(self, request):
        create_serializer = DailyMetricsSerializer(
            data=request.data,
            context={"request": request}
        )

        if not create_serializer.is_valid():
            return Response(create_serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        record = create_serializer.save()

        serializer = DailyMetricsRecordReadSerializer(record)
        return Response(serializer.data)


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
            serializer_class=DailyMetricsRecordReadSerializer,
            queryset=records,
            request=request,
            view=self,
        )


class DailyMetricsUpdateApi(ApiAuthMixin, APIView):
    def post(self, request):
        record = get_object_or_404(
            DailyMetricsRecord,
            date=request.data.get("date", timezone.now().date()),
            user=request.user
        )

        serializer = DailyMetricsSerializer(
            instance=record,
            data=request.data,
            context={"request": request}
        )

        serializer.is_valid(raise_exception=True)
        record = serializer.save()

        read_serializer = DailyMetricsRecordReadSerializer(record)
        return Response(read_serializer.data)


class MeasurementTypeListCreateApi(ApiAuthMixin, APIView):
    class OutputSerializer(serializers.Serializer):
        id = serializers.IntegerField()
        name = serializers.CharField()
        unit = serializers.CharField()
        category = serializers.CharField()
        description = serializers.CharField()
        is_system = serializers.SerializerMethodField()

        def get_is_system(self, obj):
            return obj.owner_id is None

    class InputSerializer(serializers.Serializer):
        name = serializers.CharField(max_length=50)
        unit = serializers.CharField(max_length=10)
        category = serializers.ChoiceField(choices=MeasurementType.CATEGORY_CHOICES)
        description = serializers.CharField(default="", allow_blank=True)

    class Pagination(LimitOffsetPagination):
        default_limit = 50

    def get(self, request) -> Response:
        types = measurement_type_list(user=request.user)
        return get_paginated_response(
            pagination_class=self.Pagination,
            serializer_class=self.OutputSerializer,
            queryset=types,
            request=request,
            view=self,
        )

    def post(self, request) -> Response:
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        mt = measurement_type_create(user=request.user, **serializer.validated_data)
        return Response(self.OutputSerializer(mt).data, status=status.HTTP_201_CREATED)


class MeasurementTypeDetailApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        name = serializers.CharField(max_length=50, required=False)
        unit = serializers.CharField(max_length=10, required=False)
        category = serializers.ChoiceField(choices=MeasurementType.CATEGORY_CHOICES, required=False)
        description = serializers.CharField(allow_blank=True, required=False)

    def put(self, request, measurement_type_id: int) -> Response:
        mt = get_object_or_404(MeasurementType, id=measurement_type_id, owner=request.user)
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        mt = measurement_type_update(measurement_type=mt, **serializer.validated_data)
        return Response(
            MeasurementTypeListCreateApi.OutputSerializer(mt).data,
            status=status.HTTP_200_OK,
        )

    def delete(self, request, measurement_type_id: int) -> Response:
        measurement_type_delete(measurement_type_id=measurement_type_id, user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class DailyMetricsAnalyticsApi(ApiAuthMixin, APIView):
    class OutputSerializer(serializers.Serializer):
        measurement_type_id = serializers.IntegerField()
        measurement_type_name = serializers.CharField()
        unit = serializers.CharField()
        date_from = serializers.DateField()
        date_to = serializers.DateField()
        count = serializers.IntegerField()
        min = serializers.FloatField(allow_null=True)
        max = serializers.FloatField(allow_null=True)
        avg = serializers.FloatField(allow_null=True)
        latest = serializers.FloatField(allow_null=True)
        history = serializers.ListField(
            child=serializers.DictField()
        )

    def get(self, request) -> Response:
        measurement_type_id = request.query_params.get("measurement_type_id")
        if not measurement_type_id:
            return Response({"measurement_type_id": ["This field is required."]}, status=status.HTTP_400_BAD_REQUEST)

        date_from = None
        date_to = None

        raw_from = request.query_params.get("date_from")
        raw_to = request.query_params.get("date_to")

        if raw_from:
            try:
                date_from = date.fromisoformat(raw_from)
            except ValueError:
                return Response({"date_from": ["Invalid date format. Use YYYY-MM-DD."]}, status=status.HTTP_400_BAD_REQUEST)
        if raw_to:
            try:
                date_to = date.fromisoformat(raw_to)
            except ValueError:
                return Response({"date_to": ["Invalid date format. Use YYYY-MM-DD."]}, status=status.HTTP_400_BAD_REQUEST)

        result = measurement_analytics(
            user=request.user,
            measurement_type_id=int(measurement_type_id),
            date_from=date_from,
            date_to=date_to,
        )
        return Response(self.OutputSerializer(result).data)
