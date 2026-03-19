from django.db import models
from django.utils import timezone


class DailyGoalRecord(models.Model):
    class GoalType(models.TextChoices):
        WEIGHT = "weight"
        STEPS = "steps"
        WATER = "water"
        CARBOHYDRATES = "carbohydrates"
        PROTEIN = "protein"
        FATS = "fats"
        CALORIES = "calories"

    name = models.CharField(max_length=100, null=True, blank=True)

    start_date = models.DateField(default=timezone.now)
    end_date = models.DateField(null=True, blank=True)

    goal_type = models.CharField(max_length=20, choices=GoalType.choices)

    user = models.ForeignKey(
        "account.Account", on_delete=models.CASCADE, related_name="daily_goal_records"
    )
