from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet
from rest_framework.pagination import LimitOffsetPagination

from common.mixins import ApiAuthMixin
from dish.models import Dish
from dish.services import dish_create, dish_update


class DishViewSet(ApiAuthMixin, ModelViewSet):
    class InputSerializer(serializers.ModelSerializer):
        class Meta:
            model = Dish
            fields = ("name", "description", "calories", "carbohydrates", "proteins", "fats")

    class OutputSerializer(serializers.ModelSerializer):
        class Meta:
            model = Dish
            fields = ("id", "name", "description", "calories", "carbohydrates", "proteins", "fats")

    class Pagination(LimitOffsetPagination):
        default_limit = 50

    http_method_names = ["get", "post", "put", "delete"]
    pagination_class = Pagination

    def get_queryset(self):
        return Dish.objects.filter(created_by=self.request.user)

    def get_serializer_class(self):
        if self.action in ("list", "retrieve"):
            return self.OutputSerializer
        return self.InputSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dish = dish_create(data=serializer.validated_data, user=request.user)
        return Response(self.OutputSerializer(dish).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        serializer = self.InputSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        dish = self.get_object()
        dish = dish_update(dish=dish, data=serializer.validated_data)
        return Response(self.OutputSerializer(dish).data)
