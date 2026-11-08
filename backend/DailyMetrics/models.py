from django.db import models
from django.db.models import Q
from django.utils import timezone


class MeasurementType(models.Model):
    """
    Defines a type of measurement that can be recorded for a user.
    owner=None means system type (admin-managed); owner set means user-created type.
    """

    BODY = "body"
    ACTIVITY = "activity"
    NUTRITION = "nutrition"

    CATEGORY_CHOICES = [
        (BODY, "Body"),
        (ACTIVITY, "Activity"),
        (NUTRITION, "Nutrition"),
    ]

    name = models.CharField(
        max_length=50,
        help_text="Internal measurement name (weight, waist, steps, etc.)"
    )

    owner = models.ForeignKey(
        "account.Account",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="measurement_types",
    )

    unit = models.CharField(
        max_length=10,
        help_text="Measurement unit (kg, cm, ml, steps, %)"
    )

    category = models.CharField(
        max_length=20,
        choices=CATEGORY_CHOICES,
        help_text="Category used for grouping measurements"
    )

    description = models.TextField(
        blank=True
    )

    is_circumference = models.BooleanField(
        default=False,
        help_text="True if measurement is a body circumference"
    )

    is_body_composition = models.BooleanField(
        default=False,
        help_text="True if measurement represents body composition"
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["name", "owner"],
                condition=Q(owner__isnull=False),
                name="unique_measurement_type_name_per_owner",
            ),
            models.UniqueConstraint(
                fields=["name"],
                condition=Q(owner__isnull=True),
                name="unique_measurement_type_name_system",
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.unit})"


class DailyMetricsRecord(models.Model):
    date = models.DateField(default=timezone.now)
    user = models.ForeignKey(
        "account.Account", on_delete=models.CASCADE, related_name="daily_metrics_records"
    )
 
    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["date", "user"],
                name="unique_daily_metrics_record")
        ]


class MeasurementValue(models.Model):
    record = models.ForeignKey(
        DailyMetricsRecord,
        related_name="values",
        on_delete=models.CASCADE,
    )

    measurement_type = models.ForeignKey(
        MeasurementType,
        on_delete=models.CASCADE,
    )

    value = models.FloatField()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["record", "measurement_type"],
                name="unique_measurement_value_per_record"
            )
        ]
