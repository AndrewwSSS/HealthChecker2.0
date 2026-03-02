from datetime import datetime

from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.pagination import LimitOffsetPagination

from common.mixins import ApiAuthMixin
from common.pagination import get_paginated_response
from dish.models import Dish
from meal.models import Meal
from meal.serializers import MealListOutputSerializer
from meal.services import meal_totals_queryset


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

        meal =Meal.objects.create(
            date=serializer.validated_data["date"],
            user=request.user,
        )

        data = self.OutputSerializer(meal).data
        return Response(data, status=status.HTTP_201_CREATED)


class MealAddDishApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        dish_id = serializers.IntegerField()
        grams = serializers.IntegerField()

    def post(self, request, meal_id: int) -> Response:
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        meal = get_object_or_404(Meal, id=meal_id, user=request.user)
        dish = get_object_or_404(Dish, id=serializer.validated_data["dish_id"])

        meal.dishes.add(
            dish,
            through_defaults={"grams": serializer.validated_data["grams"]},
        )

        return Response(status=status.HTTP_200_OK)


class MealsListApi(ApiAuthMixin, APIView):
    class Pagination(LimitOffsetPagination):
        default_limit = 50


    def get(self, request) -> Response:
        meals = Meal.objects.filter(
            user=request.user,
            date__date__month=datetime.now().month,
            date__date__year=datetime.now().year,
        )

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
        meal = get_object_or_404(Meal, id=meal_id, user=request.user)
        meal.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)

