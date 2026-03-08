from datetime import datetime

from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.pagination import LimitOffsetPagination
from rest_framework.views import APIView

from django.shortcuts import get_object_or_404

from DailyMetrics.models import DailyMetricsRecord
from common.mixins import ApiAuthMixin
from common.pagination import get_paginated_response
from DailyMetrics.serializers import (
    DailyMetricsRecordReadSerializer,
    DailyMetricsSerializer,
)



class DailyMetricsGetApi(ApiAuthMixin, APIView):
    def get(self, request):
        data = {**request.query_params.dict(), **request.data}
        create_serializer = DailyMetricsSerializer(
            data=data,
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

