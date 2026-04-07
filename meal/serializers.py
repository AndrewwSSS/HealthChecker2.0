from rest_framework import serializers

from meal.models import MealDish, MealProduct, SavedMeal, SavedMealDish, SavedMealProduct


class MealListOutputSerializer(serializers.Serializer):
    class MealProductOutputSerializer(serializers.ModelSerializer):
        id = serializers.IntegerField(source="product_id", allow_null=True)
        name = serializers.SerializerMethodField()
        description = serializers.SerializerMethodField()
        grams = serializers.IntegerField()

        def get_name(self, obj):
            if obj.product_id is not None and obj.product is not None:
                return obj.product.name
            return obj.name_snapshot

        def get_description(self, obj):
            if obj.product_id is not None and obj.product is not None:
                return obj.product.description
            return ""

        class Meta:
            model = MealProduct
            fields = ("id", "name", "description", "grams")

    class MealDishOutputSerializer(serializers.ModelSerializer):
        id = serializers.IntegerField(source="dish_id", allow_null=True)
        name = serializers.SerializerMethodField()
        description = serializers.SerializerMethodField()
        grams = serializers.IntegerField()

        def get_name(self, obj):
            if obj.dish_id is not None and obj.dish is not None:
                return obj.dish.name
            return obj.name_snapshot

        def get_description(self, obj):
            if obj.dish_id is not None and obj.dish is not None:
                return obj.dish.description
            return ""

        class Meta:
            model = MealDish
            fields = ("id", "name", "description", "grams")

    id = serializers.IntegerField()
    date = serializers.DateTimeField()
    user_id = serializers.IntegerField()
    meal_type = serializers.CharField()

    products = MealProductOutputSerializer(many=True, source="mealproduct_set")
    dishes = MealDishOutputSerializer(many=True, source="mealdish_set")

    total_calories = serializers.FloatField()
    total_proteins = serializers.FloatField()
    total_carbohydrates = serializers.FloatField()
    total_fats = serializers.FloatField()

    is_ai_calculated = serializers.BooleanField()
    ai_calories = serializers.FloatField(allow_null=True)
    ai_proteins = serializers.FloatField(allow_null=True)
    ai_fats = serializers.FloatField(allow_null=True)
    ai_carbohydrates = serializers.FloatField(allow_null=True)
    ai_explanation = serializers.CharField()


class SavedMealOutputSerializer(serializers.ModelSerializer):
    class SavedMealProductOutputSerializer(serializers.ModelSerializer):
        product_id = serializers.IntegerField(allow_null=True)
        name = serializers.SerializerMethodField()
        grams = serializers.IntegerField()

        def get_name(self, obj):
            if obj.product_id is not None and obj.product is not None:
                return obj.product.name
            return obj.name_snapshot

        class Meta:
            model = SavedMealProduct
            fields = ("product_id", "name", "grams")

    class SavedMealDishOutputSerializer(serializers.ModelSerializer):
        dish_id = serializers.IntegerField(allow_null=True)
        name = serializers.SerializerMethodField()
        grams = serializers.IntegerField()

        def get_name(self, obj):
            if obj.dish_id is not None and obj.dish is not None:
                return obj.dish.name
            return obj.name_snapshot

        class Meta:
            model = SavedMealDish
            fields = ("dish_id", "name", "grams")

    products = SavedMealProductOutputSerializer(many=True, source="saved_products")
    dishes = SavedMealDishOutputSerializer(many=True, source="saved_dishes")

    class Meta:
        model = SavedMeal
        fields = ("id", "name", "products", "dishes")
