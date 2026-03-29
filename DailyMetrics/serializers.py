from rest_framework import serializers
from django.db.models import Q
from django.utils import timezone

from DailyMetrics.models import (
    DailyMetricsRecord,
    MeasurementType,
    MeasurementValue
)


class DailyMetricsSerializer(serializers.ModelSerializer):
    date = serializers.DateField(required=False, default=lambda: timezone.now().date())
    measurements = serializers.DictField(write_only=True, required=False, default=dict)

    class Meta:
        model = DailyMetricsRecord
        fields = ["date", "measurements"]

    def create(self, validated_data):
        user = self.context["request"].user
        measurements = validated_data.pop("measurements", {}) 

        record, _ = DailyMetricsRecord.objects.get_or_create(
            user=user,
            date=validated_data["date"]
        )

        self._save_measurements(record, measurements)

        return record

    def update(self, instance, validated_data):
        values_data = validated_data.pop("measurements", {})

        instance.date = validated_data.get("date", instance.date)
        instance.save()

        self._save_measurements(instance, values_data)

        return instance

    def _save_measurements(self, record, values_data):
        user = self.context["request"].user
        for name, value in values_data.items():
            measurement_type = MeasurementType.objects.filter(
                Q(owner__isnull=True) | Q(owner=user), name=name
            ).first()
            if measurement_type is None:
                raise serializers.ValidationError(f"Measurement type '{name}' not found.")

            MeasurementValue.objects.update_or_create(
                record=record,
                measurement_type=measurement_type,
                defaults={"value": value},
            )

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
