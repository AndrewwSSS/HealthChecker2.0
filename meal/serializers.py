from rest_framework import serializers

from meal.models import MealDish, MealProduct, SavedMeal, SavedMealDish, SavedMealProduct


class MealListOutputSerializer(serializers.Serializer):
    class MealProductOutputSerializer(serializers.ModelSerializer):
        id = serializers.IntegerField(source="product.id")
        name = serializers.CharField(source="product.name")
        description = serializers.CharField(source="product.description")
        grams = serializers.IntegerField()

        class Meta:
            model = MealProduct
            fields = ("id", "name", "description", "grams")

    class MealDishOutputSerializer(serializers.ModelSerializer):
        id = serializers.IntegerField(source="dish.id")
        name = serializers.CharField(source="dish.name")
        description = serializers.CharField(source="dish.description")
        grams = serializers.IntegerField()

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
        product_id = serializers.IntegerField(source="product.id")
        name = serializers.CharField(source="product.name")
        grams = serializers.IntegerField()

        class Meta:
            model = SavedMealProduct
            fields = ("product_id", "name", "grams")

    class SavedMealDishOutputSerializer(serializers.ModelSerializer):
        dish_id = serializers.IntegerField(source="dish.id")
        name = serializers.CharField(source="dish.name")
        grams = serializers.IntegerField()

        class Meta:
            model = SavedMealDish
            fields = ("dish_id", "name", "grams")

    products = SavedMealProductOutputSerializer(many=True, source="saved_products")
    dishes = SavedMealDishOutputSerializer(many=True, source="saved_dishes")

    class Meta:
        model = SavedMeal
        fields = ("id", "name", "products", "dishes")
