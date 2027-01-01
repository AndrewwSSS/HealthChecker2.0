from django.db.models import Prefetch, Q
from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.pagination import LimitOffsetPagination
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.viewsets import ModelViewSet

from ai.registry import get_ai_provider
from common.mixins import ApiAuthMixin
from common.throttles import AiThrottleMixin
from common.validators import validate_photo_size
from dish.models import Dish, Product
from dish.selectors import NUTRITION_ORDERINGS, dish_list, product_list
from dish.services import dish_create, dish_update, product_create, product_update


class NutritionListFilterSerializer(serializers.Serializer):
    """Query params of the product and dish lists."""

    search = serializers.CharField(required=False, allow_blank=True)
    calories_min = serializers.IntegerField(required=False)
    calories_max = serializers.IntegerField(required=False)
    # default=None: a missing boolean in query params would otherwise mean False.
    is_system = serializers.BooleanField(required=False, allow_null=True, default=None)
    ordering = serializers.ChoiceField(choices=NUTRITION_ORDERINGS, required=False)


# Per 100 g; the AI suggestion endpoints use the same rule.
NUTRITION_KWARGS = {"min_value": 0}


class ProductViewSet(ApiAuthMixin, ModelViewSet):
    class InputSerializer(serializers.ModelSerializer):
        class Meta:
            model = Product
            fields = ("name", "description", "is_public", "calories", "carbohydrates", "proteins", "fats", "photo")
            extra_kwargs = {
                "photo": {"validators": [validate_photo_size]},
                "calories": NUTRITION_KWARGS,
                "carbohydrates": NUTRITION_KWARGS,
                "proteins": NUTRITION_KWARGS,
                "fats": NUTRITION_KWARGS,
            }

    class OutputSerializer(serializers.ModelSerializer):
        class Meta:
            model = Product
            fields = ("id", "name", "description", "is_public", "owner_id", "calories", "carbohydrates", "proteins", "fats", "photo")

    class Pagination(LimitOffsetPagination):
        default_limit = 50

    http_method_names = ["get", "post", "put", "delete"]
    pagination_class = Pagination

    def get_queryset(self):
        filters = NutritionListFilterSerializer(data=self.request.query_params)
        filters.is_valid(raise_exception=True)
        return product_list(user=self.request.user, filters=filters.validated_data)

    def get_serializer_class(self):
        if self.action in ("list", "retrieve"):
            return self.OutputSerializer
        return self.InputSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = product_create(data=dict(serializer.validated_data), user=request.user)
        return Response(self.OutputSerializer(product).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        serializer = self.InputSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        product = self.get_object()
        if product.owner != request.user:
            raise PermissionDenied("You can only update your own products.")
        product = product_update(product=product, data=dict(serializer.validated_data))
        return Response(self.OutputSerializer(product).data)

    def destroy(self, request, *args, **kwargs):
        product = self.get_object()
        if product.owner != request.user:
            raise PermissionDenied("You can only delete your own products.")
        return super().destroy(request, *args, **kwargs)


class DishViewSet(ApiAuthMixin, ModelViewSet):
    class InputSerializer(serializers.Serializer):
        name = serializers.CharField(max_length=255)
        description = serializers.CharField(allow_blank=True, required=False, default="")
        receipt = serializers.CharField(allow_blank=True, required=False, default="")
        is_public = serializers.BooleanField(required=False, default=False)
        calories = serializers.IntegerField(**NUTRITION_KWARGS)
        carbohydrates = serializers.IntegerField(**NUTRITION_KWARGS)
        proteins = serializers.IntegerField(**NUTRITION_KWARGS)
        fats = serializers.IntegerField(**NUTRITION_KWARGS)
        photo = serializers.ImageField(required=False, allow_null=True, validators=[validate_photo_size])
        product_ids = serializers.ListField(
            child=serializers.IntegerField(), required=False, default=list
        )

    class OutputSerializer(serializers.ModelSerializer):
        products = serializers.SerializerMethodField()

        def get_products(self, obj):
            return [{"id": product.id, "name": product.name} for product in obj.products.all()]

        class Meta:
            model = Dish
            fields = (
                "id", "name", "description", "receipt", "is_public",
                "owner_id", "calories", "carbohydrates", "proteins", "fats", "photo", "products",
            )

    class Pagination(LimitOffsetPagination):
        default_limit = 50

    http_method_names = ["get", "post", "put", "delete"]
    pagination_class = Pagination

    def get_queryset(self):
        filters = NutritionListFilterSerializer(data=self.request.query_params)
        filters.is_valid(raise_exception=True)
        ingredients = Prefetch("products", queryset=Product.objects.only("id", "name"))
        return dish_list(user=self.request.user, filters=filters.validated_data).prefetch_related(ingredients)

    def get_serializer_class(self):
        if self.action in ("list", "retrieve"):
            return self.OutputSerializer
        return self.InputSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dish = dish_create(data=dict(serializer.validated_data), user=request.user)
        return Response(self.OutputSerializer(dish).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        serializer = self.InputSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        dish = self.get_object()
        if dish.owner != request.user:
            raise PermissionDenied("You can only update your own dishes.")
        dish = dish_update(dish=dish, data=dict(serializer.validated_data))
        return Response(self.OutputSerializer(dish).data)

    def destroy(self, request, *args, **kwargs):
        dish = self.get_object()
        if dish.owner != request.user:
            raise PermissionDenied("You can only delete your own dishes.")
        return super().destroy(request, *args, **kwargs)


class DishSuggestNutritionApi(ApiAuthMixin, AiThrottleMixin, APIView):
    class OutputSerializer(serializers.Serializer):
        calories = serializers.IntegerField()
        proteins = serializers.IntegerField()
        fats = serializers.IntegerField()
        carbohydrates = serializers.IntegerField()
        explanation = serializers.CharField()

    def post(self, request, dish_id: int) -> Response:
        dish = get_object_or_404(
            Dish,
            Q(owner=request.user) | Q(owner__isnull=True) | Q(is_public=True),
            id=dish_id,
        )
        product_names = list(dish.products.values_list("name", flat=True))
        provider = get_ai_provider()
        suggestion = provider.suggest_dish_nutrition(
            name=dish.name,
            description=dish.description,
            receipt=dish.receipt,
            products=product_names,
        )
        return Response(self.OutputSerializer(suggestion).data)
