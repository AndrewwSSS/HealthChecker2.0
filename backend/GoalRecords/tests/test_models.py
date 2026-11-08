import datetime

from django.test import TestCase
from django.utils import timezone

from account.models import Account
from GoalRecords.models import DailyGoalRecord


class DailyGoalRecordModelTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com",
        )

    def test_goal_creation(self):
        goal = DailyGoalRecord.objects.create(
            user=self.user,
            goal_type=DailyGoalRecord.GoalType.CALORIES,
            target_value=2000.0,
            start_date=timezone.now().date(),
        )
        self.assertEqual(goal.goal_type, "calories")
        self.assertEqual(goal.target_value, 2000.0)
        self.assertIsNone(goal.end_date)

    def test_is_active_no_end_date(self):
        goal = DailyGoalRecord.objects.create(
            user=self.user,
            goal_type=DailyGoalRecord.GoalType.STEPS,
            target_value=10000.0,
            start_date=timezone.now().date(),
        )
        self.assertTrue(goal.is_active)

    def test_is_active_future_end_date(self):
        future = timezone.now().date() + datetime.timedelta(days=30)
        goal = DailyGoalRecord.objects.create(
            user=self.user,
            goal_type=DailyGoalRecord.GoalType.WATER,
            target_value=2000.0,
            start_date=timezone.now().date(),
            end_date=future,
        )
        self.assertTrue(goal.is_active)

    def test_is_not_active_past_end_date(self):
        past = timezone.now().date() - datetime.timedelta(days=1)
        goal = DailyGoalRecord.objects.create(
            user=self.user,
            goal_type=DailyGoalRecord.GoalType.WEIGHT,
            target_value=75.0,
            start_date=timezone.now().date() - datetime.timedelta(days=30),
            end_date=past,
        )
        self.assertFalse(goal.is_active)
