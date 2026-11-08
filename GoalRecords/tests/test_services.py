import datetime

from django.test import TestCase
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from account.models import Account
from GoalRecords.models import DailyGoalRecord
from GoalRecords.services import goal_create, goal_delete, goal_update


class GoalCreateServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com",
        )

    def test_create_goal(self):
        goal = goal_create(
            user=self.user,
            goal_type=DailyGoalRecord.GoalType.CALORIES,
            target_value=2000.0,
            start_date=timezone.now().date(),
        )
        self.assertEqual(goal.target_value, 2000.0)
        self.assertEqual(goal.goal_type, "calories")
        self.assertIsNone(goal.end_date)

    def test_create_duplicate_active_goal_raises(self):
        goal_create(
            user=self.user,
            goal_type=DailyGoalRecord.GoalType.CALORIES,
            target_value=2000.0,
            start_date=timezone.now().date(),
        )
        with self.assertRaises(ValidationError):
            goal_create(
                user=self.user,
                goal_type=DailyGoalRecord.GoalType.CALORIES,
                target_value=2500.0,
                start_date=timezone.now().date(),
            )

    def test_create_second_active_goal_different_type(self):
        goal_create(
            user=self.user,
            goal_type=DailyGoalRecord.GoalType.CALORIES,
            target_value=2000.0,
            start_date=timezone.now().date(),
        )
        goal2 = goal_create(
            user=self.user,
            goal_type=DailyGoalRecord.GoalType.STEPS,
            target_value=10000.0,
            start_date=timezone.now().date(),
        )
        self.assertIsNotNone(goal2.id)

    def test_create_new_goal_after_expired_one(self):
        past = timezone.now().date() - datetime.timedelta(days=1)
        goal_create(
            user=self.user,
            goal_type=DailyGoalRecord.GoalType.CALORIES,
            target_value=2000.0,
            start_date=timezone.now().date() - datetime.timedelta(days=30),
            end_date=past,
        )
        new_goal = goal_create(
            user=self.user,
            goal_type=DailyGoalRecord.GoalType.CALORIES,
            target_value=2200.0,
            start_date=timezone.now().date(),
        )
        self.assertIsNotNone(new_goal.id)


class GoalUpdateServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com",
        )
        self.goal = DailyGoalRecord.objects.create(
            user=self.user,
            goal_type=DailyGoalRecord.GoalType.CALORIES,
            target_value=2000.0,
            start_date=timezone.now().date(),
        )

    def test_update_target_value(self):
        updated = goal_update(goal=self.goal, data={"target_value": 2500.0})
        self.assertEqual(updated.target_value, 2500.0)

    def test_update_conflict_raises(self):
        DailyGoalRecord.objects.create(
            user=self.user,
            goal_type=DailyGoalRecord.GoalType.STEPS,
            target_value=10000.0,
            start_date=timezone.now().date(),
        )
        with self.assertRaises(ValidationError):
            goal_update(goal=self.goal, data={"goal_type": DailyGoalRecord.GoalType.STEPS})


class GoalDeleteServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com",
        )
        self.goal = DailyGoalRecord.objects.create(
            user=self.user,
            goal_type=DailyGoalRecord.GoalType.CALORIES,
            target_value=2000.0,
            start_date=timezone.now().date(),
        )

    def test_delete_goal(self):
        goal_delete(goal_id=self.goal.id, user=self.user)
        self.assertEqual(DailyGoalRecord.objects.count(), 0)

    def test_delete_other_users_goal_raises_404(self):
        other_user = Account.objects.create_user(
            username="other", email="other@example.com"
        )
        from django.http import Http404
        with self.assertRaises(Http404):
            goal_delete(goal_id=self.goal.id, user=other_user)
