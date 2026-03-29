from datetime import datetime

from rest_framework import serializers, status
from rest_framework.pagination import LimitOffsetPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from common.mixins import ApiAuthMixin
from common.pagination import get_paginated_response
from meal.selectors import meal_list
from meal.serializers import MealListOutputSerializer
from meal.services import (
    meal_add_dish,
    meal_add_product,
    meal_create,
    meal_delete,
    meal_remove_dish,
    meal_remove_product,
    meal_totals_queryset,
    meal_update_dish,
    meal_update_product,
)


class MealCreateApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        date = serializers.DateTimeField(
            default_timezone=datetime.now().astimezone().tzinfo,
            default=datetime.now().astimezone(),
        )

    class OutputSerializer(serializers.Serializer):
        id = serializers.IntegerField()
        date = serializers.DateTimeField()
        user_id = serializers.IntegerField()

    def post(self, request) -> Response:
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        meal = meal_create(
            date=serializer.validated_data["date"],
            user=request.user,
        )

        data = self.OutputSerializer(meal).data
        return Response(data, status=status.HTTP_201_CREATED)


class MealsListApi(ApiAuthMixin, APIView):
    class Pagination(LimitOffsetPagination):
        default_limit = 50

    def get(self, request) -> Response:
        meals = meal_list(user=request.user)
        meals = meal_totals_queryset(meals)

        return get_paginated_response(
            pagination_class=self.Pagination,
            serializer_class=MealListOutputSerializer,
            queryset=meals,
            request=request,
            view=self,
        )


class MealDeleteApi(ApiAuthMixin, APIView):
    def delete(self, request, meal_id: int) -> Response:
        meal_delete(meal_id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MealAddProductApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        product_id = serializers.IntegerField()
        grams = serializers.IntegerField(min_value=1)

    def post(self, request, meal_id: int) -> Response:
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        meal_add_product(
            meal_id=meal_id,
            product_id=serializer.validated_data["product_id"],
            grams=serializer.validated_data["grams"],
        )

        return Response(status=status.HTTP_200_OK)


class MealRemoveProductApi(ApiAuthMixin, APIView):
    def delete(self, request, meal_id: int, product_id: int) -> Response:
        meal_remove_product(meal_id, product_id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MealUpdateProductApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        grams = serializers.IntegerField(min_value=1)

    def put(self, request, meal_id: int, product_id: int) -> Response:
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        meal_update_product(
            meal_id=meal_id,
            product_id=product_id,
            grams=serializer.validated_data["grams"],
        )

        return Response(status=status.HTTP_200_OK)


class MealAddDishApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        dish_id = serializers.IntegerField()
        grams = serializers.IntegerField(min_value=1)

    def post(self, request, meal_id: int) -> Response:
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        meal_add_dish(
            meal_id=meal_id,
            dish_id=serializer.validated_data["dish_id"],
            grams=serializer.validated_data["grams"],
        )

        return Response(status=status.HTTP_200_OK)


class MealRemoveDishApi(ApiAuthMixin, APIView):
    def delete(self, request, meal_id: int, dish_id: int) -> Response:
        meal_remove_dish(meal_id, dish_id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MealUpdateDishApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        grams = serializers.IntegerField(min_value=1)

    def put(self, request, meal_id: int, dish_id: int) -> Response:
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        meal_update_dish(
            meal_id=meal_id,
            dish_id=dish_id,
            grams=serializer.validated_data["grams"],
        )

        return Response(status=status.HTTP_200_OK)
