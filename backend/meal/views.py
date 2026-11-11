from datetime import datetime

from rest_framework import serializers, status
from rest_framework.pagination import LimitOffsetPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from common.mixins import ApiAuthMixin
from common.throttles import AiRateThrottle
from common.pagination import get_paginated_response
from meal.models import Meal, MealType
from meal.serializers import MealListOutputSerializer, SavedMealOutputSerializer
from meal.services import (
    meal_add_dish,
    meal_add_product,
    meal_analyze_photo,
    meal_create,
    meal_create_from_saved,
    meal_delete,
    meal_remove_dish,
    meal_remove_product,
    meal_totals_queryset,
    meal_update_ai_nutrition,
    meal_update_dish,
    meal_update_product,
    saved_meal_create_from_meal,
    saved_meal_delete,
)
from meal.selectors import meal_list, saved_meal_list


class MealCreateApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        date = serializers.DateTimeField(
            default_timezone=datetime.now().astimezone().tzinfo,
            default=datetime.now().astimezone(),
        )
        meal_type = serializers.ChoiceField(
            choices=MealType.choices, default=MealType.SNACK
        )

    class OutputSerializer(serializers.Serializer):
        id = serializers.IntegerField()
        date = serializers.DateTimeField()
        user_id = serializers.IntegerField()
        meal_type = serializers.CharField()

    def post(self, request) -> Response:
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        meal = meal_create(
            date=serializer.validated_data["date"],
            meal_type=serializer.validated_data["meal_type"],
            user=request.user,
        )

        return Response(self.OutputSerializer(meal).data, status=status.HTTP_201_CREATED)


class MealsListApi(ApiAuthMixin, APIView):
    class Pagination(LimitOffsetPagination):
        default_limit = 50

    def get(self, request) -> Response:
        filters = {}
        params = request.query_params
        if params.get("date_from"):
            filters["date_from"] = params["date_from"]
        if params.get("date_to"):
            filters["date_to"] = params["date_to"]
        if params.get("meal_type"):
            filters["meal_type"] = params["meal_type"]
        meals = meal_list(user=request.user, filters=filters or None)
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
        meal_delete(meal_id, user=request.user)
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
            user=request.user,
        )

        return Response(status=status.HTTP_200_OK)


class MealRemoveProductApi(ApiAuthMixin, APIView):
    def delete(self, request, meal_id: int, product_id: int) -> Response:
        meal_remove_product(meal_id, product_id, user=request.user)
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
            user=request.user,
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
            user=request.user,
        )

        return Response(status=status.HTTP_200_OK)


class MealRemoveDishApi(ApiAuthMixin, APIView):
    def delete(self, request, meal_id: int, dish_id: int) -> Response:
        meal_remove_dish(meal_id, dish_id, user=request.user)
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
            user=request.user,
        )

        return Response(status=status.HTTP_200_OK)


class SavedMealListCreateApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        meal_id = serializers.IntegerField()
        name = serializers.CharField(max_length=100)

    class Pagination(LimitOffsetPagination):
        default_limit = 50

    def get(self, request) -> Response:
        saved_meals = saved_meal_list(user=request.user)
        return get_paginated_response(
            pagination_class=self.Pagination,
            serializer_class=SavedMealOutputSerializer,
            queryset=saved_meals,
            request=request,
            view=self,
        )

    def post(self, request) -> Response:
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        from django.shortcuts import get_object_or_404
        meal = get_object_or_404(Meal, id=serializer.validated_data["meal_id"], user=request.user)

        saved_meal = saved_meal_create_from_meal(
            meal=meal,
            name=serializer.validated_data["name"],
            user=request.user,
        )
        return Response(SavedMealOutputSerializer(saved_meal).data, status=status.HTTP_201_CREATED)


class SavedMealDetailApi(ApiAuthMixin, APIView):
    def delete(self, request, saved_meal_id: int) -> Response:
        saved_meal_delete(saved_meal_id=saved_meal_id, user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class SavedMealLoadApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        date = serializers.DateTimeField(
            default_timezone=datetime.now().astimezone().tzinfo,
            default=datetime.now().astimezone(),
        )
        meal_type = serializers.ChoiceField(
            choices=MealType.choices, default=MealType.SNACK
        )

    def post(self, request, saved_meal_id: int) -> Response:
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        meal = meal_create_from_saved(
            saved_meal_id=saved_meal_id,
            date=serializer.validated_data["date"],
            meal_type=serializer.validated_data["meal_type"],
            user=request.user,
        )

        meal_with_totals = meal_totals_queryset(
            Meal.objects.filter(id=meal.id)
        ).first()
        return Response(MealListOutputSerializer(meal_with_totals).data, status=status.HTTP_201_CREATED)


class MealAnalyzePhotoApi(ApiAuthMixin, APIView):
    """Returns the AI's guess for a meal photo. Nothing is saved until the user applies it."""

    MAX_PHOTO_BYTES = 10 * 1024 * 1024
    throttle_classes = (AiRateThrottle,)

    class InputSerializer(serializers.Serializer):
        photo = serializers.ImageField()

        def validate_photo(self, photo):
            # The whole photo is read into memory and sent to the AI provider.
            if photo.size > MealAnalyzePhotoApi.MAX_PHOTO_BYTES:
                raise serializers.ValidationError("The photo must be 10 MB or smaller.")
            return photo

    class OutputSerializer(serializers.Serializer):
        calories = serializers.IntegerField()
        proteins = serializers.IntegerField()
        fats = serializers.IntegerField()
        carbohydrates = serializers.IntegerField()
        explanation = serializers.CharField()

    def post(self, request, meal_id: int) -> Response:
        from django.shortcuts import get_object_or_404
        get_object_or_404(Meal, id=meal_id, user=request.user)
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        suggestion = meal_analyze_photo(photo_bytes=serializer.validated_data["photo"].read())

        return Response(self.OutputSerializer(suggestion).data)


class MealUpdateAiNutritionApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        calories = serializers.FloatField(required=False, min_value=0)
        proteins = serializers.FloatField(required=False, min_value=0)
        fats = serializers.FloatField(required=False, min_value=0)
        carbohydrates = serializers.FloatField(required=False, min_value=0)
        explanation = serializers.CharField(required=False, allow_blank=True, max_length=2000)

    def put(self, request, meal_id: int) -> Response:
        from django.shortcuts import get_object_or_404
        meal = get_object_or_404(Meal, id=meal_id, user=request.user)
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        meal = meal_update_ai_nutrition(meal=meal, **serializer.validated_data)

        meal_with_totals = meal_totals_queryset(Meal.objects.filter(id=meal.id)).first()
        return Response(MealListOutputSerializer(meal_with_totals).data)
