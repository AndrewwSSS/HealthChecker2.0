from django.shortcuts import render

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import request, serializers
from rest_framework import status
from rest_framework.pagination import LimitOffsetPagination

from dish.models import Dish
from common.mixins import ApiAuthMixin
from common.pagination import get_paginated_response
from dish.services import dish_get_or_404, dish_update


class CreateDishApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        name = serializers.CharField(required=True, max_length=100, min_length=5)
        description = serializers.CharField(
            required=False, max_length=500, allow_blank=True
        )

        calories = serializers.IntegerField(required=True, min_value=1)
        carbohydrates = serializers.IntegerField(required=True, min_value=1)
        proteins = serializers.IntegerField(required=True, min_value=1)
        fats = serializers.IntegerField(required=True, min_value=1)

    def post(self, request):
        data = self.InputSerializer(data=request.data)

        if not data.is_valid():
            return Response(data.errors, status=status.HTTP_400_BAD_REQUEST)

        Dish.objects.create(**data.validated_data, created_by=request.user)

        return Response(status=status.HTTP_201_CREATED)


class DishListApi(ApiAuthMixin, APIView):
    class Pagination(LimitOffsetPagination):
        default_limit = 50

    class OutputSerializer(serializers.ModelSerializer):
        class Meta:
            model = Dish
            fields = (
                "id",
                "name",
                "description",
                "calories",
                "carbohydrates",
                "proteins",
                "fats",
            )

    def get(self, request):

        dishes = Dish.objects.all().filter(created_by=request.user)

        return get_paginated_response(
            serializer_class=self.OutputSerializer,
            queryset=dishes,
            request=request,
            pagination_class=self.Pagination,
            view=self,
        )


class DishUpdateApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        name = serializers.CharField(required=False, max_length=100, min_length=5)
        description = serializers.CharField(
            required=False, max_length=500, allow_blank=True
        )

        calories = serializers.IntegerField(min_value=1, required=False)
        carbohydrates = serializers.IntegerField(required=False, min_value=1)
        proteins = serializers.IntegerField(required=False, min_value=1)
        fats = serializers.IntegerField(required=False, min_value=1)

    def put(self, request, dish_id: int):
        data = self.InputSerializer(data=request.data)

        if not data.is_valid():
            return Response(data.errors, status=status.HTTP_400_BAD_REQUEST)

        dish = dish_get_or_404(dish_id)

        dish = dish_update(dish=dish, data=data.validated_data)

        data = DishListApi.OutputSerializer(dish).data
        return Response(data=data, status=status.HTTP_200_OK)


class DishDeleteApi(ApiAuthMixin, APIView):
    def delete(self, request, dish_id: int):
        dish = dish_get_or_404(dish_id)
        dish.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)
