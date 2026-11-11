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

    class Direction(models.TextChoices):
        INCREASE = "increase"  # reach at least the target
        DECREASE = "decrease"  # get down to the target, from start_value
        LIMIT = "limit"  # stay at or under the target each day

    name = models.CharField(max_length=100, null=True, blank=True)
    target_value = models.FloatField()

    start_date = models.DateField(default=timezone.localdate)
    end_date = models.DateField(null=True, blank=True)

    goal_type = models.CharField(max_length=20, choices=GoalType.choices)
    direction = models.CharField(
        max_length=10, choices=Direction.choices, default=Direction.INCREASE
    )
    # Where a "decrease" goal starts (e.g. 85 kg). Progress is measured from here.
    start_value = models.FloatField(null=True, blank=True)

    user = models.ForeignKey(
        "account.Account", on_delete=models.CASCADE, related_name="daily_goal_records"
    )

    @property
    def is_active(self) -> bool:
        today = timezone.localdate()
        return self.end_date is None or self.end_date >= today
