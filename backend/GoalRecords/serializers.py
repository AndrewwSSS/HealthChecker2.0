from django.utils import timezone
from rest_framework import serializers

from GoalRecords.models import DailyGoalRecord


class GoalInputSerializer(serializers.Serializer):
    goal_type = serializers.ChoiceField(choices=DailyGoalRecord.GoalType.choices)
    target_value = serializers.FloatField(min_value=0)
    name = serializers.CharField(max_length=100, required=False, allow_null=True, default=None)
    start_date = serializers.DateField(default=lambda: timezone.now().date())
    end_date = serializers.DateField(required=False, allow_null=True, default=None)


class GoalOutputSerializer(serializers.ModelSerializer):
    is_active = serializers.SerializerMethodField()

    def get_is_active(self, obj) -> bool:
        return obj.is_active

    class Meta:
        model = DailyGoalRecord
        fields = ("id", "goal_type", "target_value", "name", "start_date", "end_date", "is_active")
