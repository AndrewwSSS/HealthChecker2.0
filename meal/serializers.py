from rest_framework import serializers

from meal.models import MealDish, MealProduct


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

    products = MealProductOutputSerializer(many=True, source="mealproduct_set")
    dishes = MealDishOutputSerializer(many=True, source="mealdish_set")

    total_calories = serializers.FloatField()
    total_proteins = serializers.FloatField()
    total_carbohydrates = serializers.FloatField()
    total_fats = serializers.FloatField()
