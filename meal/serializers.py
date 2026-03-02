from rest_framework import serializers

from meal.models import MealDish


class MealListOutputSerializer(serializers.Serializer):
    class MealDishOutputSerializer(serializers.ModelSerializer):
        id = serializers.IntegerField(source="dish.id")
        name = serializers.CharField(source="dish.__str__")
        description = serializers.CharField(source="dish.description")

        grams = serializers.IntegerField()

        class Meta:
            model = MealDish
            fields = ("id", "name", "description", "grams")
            
    id = serializers.IntegerField()
    date = serializers.DateTimeField()
    user_id = serializers.IntegerField()

    dishes = MealDishOutputSerializer(many=True, source="mealdish_set")
    total_calories = serializers.FloatField()
    total_protein = serializers.FloatField()
    total_carbs = serializers.FloatField()
    total_fat = serializers.FloatField() 