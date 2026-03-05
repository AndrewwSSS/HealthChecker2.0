from django.db import models
from django.utils import timezone


class DailyMetricsRecord(models.Model):
    date = models.DateField(default=timezone.now)
    user = models.ForeignKey(
        "account.Account", on_delete=models.CASCADE, related_name="daily_metrics_records"
    )
    watter = models.PositiveIntegerField(default=0)
    steps = models.PositiveIntegerField(default=0)
    weight = models.FloatField(null=True, blank=True)

    goal_weight = models.FloatField(null=True, blank=True)
    goal_steps = models.PositiveIntegerField(null=True, blank=True)
    goal_watter = models.PositiveIntegerField(null=True, blank=True)

    goal_carbohydrates = models.FloatField(null=True, blank=True)
    goal_protein = models.FloatField(null=True, blank=True)
    goal_fats = models.FloatField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["date", "user"],
                name="unique_daily_metrics_record")
        ]
