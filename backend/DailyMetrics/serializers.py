from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from DailyMetrics.models import DailyMetricsRecord
from DailyMetrics.services import daily_metrics_update, measurement_values_save


class DailyMetricsSerializer(serializers.ModelSerializer):
    date = serializers.DateField(required=False, default=lambda: timezone.now().date())
    measurements = serializers.DictField(write_only=True, required=False, default=dict)

    class Meta:
        model = DailyMetricsRecord
        fields = ["date", "measurements"]

    def create(self, validated_data):
        return daily_metrics_update(
            date=validated_data["date"],
            user=self.context["request"].user,
            data=validated_data.get("measurements", {}),
        )

    @transaction.atomic
    def update(self, instance, validated_data):
        instance.date = validated_data.get("date", instance.date)
        instance.save()
        measurement_values_save(record=instance, data=validated_data.get("measurements", {}))
        return instance


class DailyMetricsRecordReadSerializer(serializers.ModelSerializer):
    measurements = serializers.SerializerMethodField()

    class Meta:
        model = DailyMetricsRecord
        fields = ["date", "measurements"]

    def get_measurements(self, obj):
        return {
            v.measurement_type.name: v.value
            for v in obj.values.all()
        }
