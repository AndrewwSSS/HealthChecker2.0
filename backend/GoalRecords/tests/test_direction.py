from datetime import timedelta

from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import SimpleTestCase, TestCase, TransactionTestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.test import APITestCase

from account.models import Account
from DailyMetrics.models import DailyMetricsRecord, MeasurementType, MeasurementValue
from GoalRecords.models import DailyGoalRecord
from GoalRecords.selectors import GoalStatus, goal_progress, goal_statistics
from GoalRecords.services import goal_create, goal_update

Direction = DailyGoalRecord.Direction


class GoalProgressTests(SimpleTestCase):
    def progress(self, direction, actual, target, start_value=None):
        return goal_progress(
            direction=direction, actual=actual, target=target, start_value=start_value
        )

    def test_increase_in_progress(self):
        self.assertEqual(self.progress(Direction.INCREASE, 5000, 10000), (50.0, GoalStatus.IN_PROGRESS))

    def test_increase_achieved_at_target(self):
        self.assertEqual(self.progress(Direction.INCREASE, 10000, 10000), (100.0, GoalStatus.ACHIEVED))

    def test_decrease_above_target_is_not_achieved(self):
        # 85 kg, goal 75 kg from 90 kg: a third of the way.
        percent, goal_status = self.progress(Direction.DECREASE, 85, 75, start_value=90)
        self.assertEqual(percent, 33.3)
        self.assertEqual(goal_status, GoalStatus.IN_PROGRESS)

    def test_decrease_achieved_at_or_below_target(self):
        self.assertEqual(self.progress(Direction.DECREASE, 75, 75, start_value=90), (100.0, GoalStatus.ACHIEVED))
        self.assertEqual(self.progress(Direction.DECREASE, 74, 75, start_value=90)[1], GoalStatus.ACHIEVED)

    def test_decrease_above_start_is_zero_not_negative(self):
        self.assertEqual(self.progress(Direction.DECREASE, 92, 75, start_value=90), (0.0, GoalStatus.IN_PROGRESS))

    def test_limit_within_and_over(self):
        self.assertEqual(self.progress(Direction.LIMIT, 1100, 2200), (50.0, GoalStatus.WITHIN_LIMIT))
        self.assertEqual(self.progress(Direction.LIMIT, 2200, 2200)[1], GoalStatus.WITHIN_LIMIT)
        self.assertEqual(self.progress(Direction.LIMIT, 2500, 2200)[1], GoalStatus.OVER_LIMIT)

    def test_limit_zero_target(self):
        self.assertEqual(self.progress(Direction.LIMIT, 0, 0), (0.0, GoalStatus.WITHIN_LIMIT))
        self.assertEqual(self.progress(Direction.LIMIT, 5, 0), (100.0, GoalStatus.OVER_LIMIT))

    def test_no_data(self):
        self.assertEqual(self.progress(Direction.DECREASE, None, 75, start_value=90), (0.0, GoalStatus.NO_DATA))


class GoalDirectionStatisticsTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="testuser", email="test@example.com")
        self.today = timezone.localdate()
        self.weight_type = MeasurementType.objects.create(name="weight", unit="kg", category="body")

    def _weight(self, day, value, user=None):
        record, _ = DailyMetricsRecord.objects.get_or_create(user=user or self.user, date=day)
        MeasurementValue.objects.create(record=record, measurement_type=self.weight_type, value=value)

    def _weight_goal(self, **kwargs):
        return DailyGoalRecord.objects.create(
            user=self.user, goal_type="weight", target_value=75,
            direction=Direction.DECREASE, start_value=90,
            start_date=self.today - timedelta(days=30), **kwargs,
        )

    def test_weight_loss_goal_not_achieved_above_target(self):
        self._weight_goal()
        self._weight(self.today, 85)
        stat = goal_statistics(user=self.user, for_date=self.today)["statistics"][0]
        self.assertEqual(stat["actual_value"], 85)
        self.assertEqual(stat["progress_percent"], 33.3)
        self.assertEqual(stat["status"], GoalStatus.IN_PROGRESS)
        self.assertEqual(stat["direction"], Direction.DECREASE)
        self.assertEqual(stat["start_value"], 90)

    def test_weight_uses_latest_earlier_value(self):
        self._weight_goal()
        self._weight(self.today - timedelta(days=5), 88)
        self._weight(self.today - timedelta(days=2), 80)
        stat = goal_statistics(user=self.user, for_date=self.today)["statistics"][0]
        self.assertEqual(stat["actual_value"], 80)

    def test_weight_ignores_later_values(self):
        self._weight_goal()
        self._weight(self.today - timedelta(days=3), 88)
        self._weight(self.today, 74)
        stat = goal_statistics(user=self.user, for_date=self.today - timedelta(days=1))["statistics"][0]
        self.assertEqual(stat["actual_value"], 88)

    def test_weight_without_any_value_is_no_data(self):
        self._weight_goal()
        stat = goal_statistics(user=self.user, for_date=self.today)["statistics"][0]
        self.assertIsNone(stat["actual_value"])
        self.assertEqual(stat["status"], GoalStatus.NO_DATA)

    def test_weight_ignores_other_users(self):
        other = Account.objects.create_user(username="other", email="other@example.com")
        self._weight_goal()
        self._weight(self.today, 70, user=other)
        stat = goal_statistics(user=self.user, for_date=self.today)["statistics"][0]
        self.assertEqual(stat["status"], GoalStatus.NO_DATA)

    def test_calorie_limit_goal(self):
        DailyGoalRecord.objects.create(
            user=self.user, goal_type="calories", target_value=2200,
            direction=Direction.LIMIT, start_date=self.today,
        )
        stat = goal_statistics(user=self.user, for_date=self.today)["statistics"][0]
        self.assertEqual(stat["actual_value"], 0)
        self.assertEqual(stat["status"], GoalStatus.WITHIN_LIMIT)


class GoalDirectionServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="testuser", email="test@example.com")
        self.today = timezone.localdate()

    def _create(self, **kwargs):
        data = {"user": self.user, "goal_type": "weight", "target_value": 75, "start_date": self.today}
        return goal_create(**{**data, **kwargs})

    def test_default_direction_is_increase(self):
        self.assertEqual(self._create().direction, Direction.INCREASE)

    def test_decrease_goal_saved(self):
        goal = self._create(direction=Direction.DECREASE, start_value=85)
        self.assertEqual(goal.direction, Direction.DECREASE)
        self.assertEqual(goal.start_value, 85)

    def test_decrease_without_start_value_raises(self):
        with self.assertRaises(ValidationError) as ctx:
            self._create(direction=Direction.DECREASE)
        self.assertIn("start_value", ctx.exception.detail)

    def test_decrease_start_not_above_target_raises(self):
        with self.assertRaises(ValidationError):
            self._create(direction=Direction.DECREASE, start_value=75)

    def test_update_to_decrease_needs_start_value(self):
        goal = self._create()
        with self.assertRaises(ValidationError):
            goal_update(goal=goal, data={"direction": Direction.DECREASE})

    def test_update_target_checked_against_stored_start(self):
        goal = self._create(direction=Direction.DECREASE, start_value=85)
        with self.assertRaises(ValidationError):
            goal_update(goal=goal, data={"target_value": 90})
        goal = goal_update(goal=goal, data={"target_value": 70})
        self.assertEqual(goal.target_value, 70)


class GoalDirectionApiTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser", email="test@example.com", password="password123"
        )
        self.client.force_authenticate(user=self.user)
        self.url = reverse("goals-list-create")

    def test_create_returns_direction_and_start_value(self):
        response = self.client.post(self.url, {
            "goal_type": "weight", "target_value": 75,
            "direction": "decrease", "start_value": 85,
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["direction"], "decrease")
        self.assertEqual(response.data["start_value"], 85)

    def test_create_decrease_without_start_value_returns_400(self):
        response = self.client.post(self.url, {
            "goal_type": "weight", "target_value": 75, "direction": "decrease",
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("start_value", response.data)

    def test_unknown_direction_returns_400(self):
        response = self.client.post(self.url, {
            "goal_type": "steps", "target_value": 10000, "direction": "sideways",
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_partial_update_keeps_direction(self):
        goal = DailyGoalRecord.objects.create(
            user=self.user, goal_type="calories", target_value=2200,
            direction=Direction.LIMIT, start_date=timezone.localdate(),
        )
        url = reverse("goal-detail", args=[goal.id])
        response = self.client.put(url, {"target_value": 2000})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["direction"], "limit")


class MarkWeightLossGoalsMigrationTests(TransactionTestCase):
    """The 0002 data step marks existing weight-loss goals as "decrease"."""

    before = [("GoalRecords", "0001_initial"), ("DailyMetrics", "0001_initial")]
    after = [("GoalRecords", "0002_goal_direction")]

    def setUp(self):
        executor = MigrationExecutor(connection)
        executor.migrate(self.before)
        apps = executor.loader.project_state(self.before).apps

        Account = apps.get_model("account", "Account")
        Goal = apps.get_model("GoalRecords", "DailyGoalRecord")
        MeasurementType = apps.get_model("DailyMetrics", "MeasurementType")
        Record = apps.get_model("DailyMetrics", "DailyMetricsRecord")
        Value = apps.get_model("DailyMetrics", "MeasurementValue")

        user = Account.objects.create(username="m", email="m@example.com")
        weight = MeasurementType.objects.create(name="weight", unit="kg", category="body")
        start = timezone.localdate() - timedelta(days=10)
        Value.objects.create(
            record=Record.objects.create(user=user, date=start - timedelta(days=1)),
            measurement_type=weight, value=90,
        )

        common = {"user": user, "start_date": start}
        self.loss_id = Goal.objects.create(goal_type="weight", target_value=75, **common).id
        self.gain_id = Goal.objects.create(
            goal_type="weight", target_value=95, start_date=start - timedelta(days=30), user=user,
        ).id
        self.steps_id = Goal.objects.create(goal_type="steps", target_value=10000, **common).id

        executor = MigrationExecutor(connection)
        executor.loader.build_graph()
        executor.migrate(self.after)

    def tearDown(self):
        executor = MigrationExecutor(connection)
        executor.loader.build_graph()
        executor.migrate(executor.loader.graph.leaf_nodes())

    def test_weight_loss_goal_becomes_decrease(self):
        loss = DailyGoalRecord.objects.get(id=self.loss_id)
        self.assertEqual(loss.direction, Direction.DECREASE)
        self.assertEqual(loss.start_value, 90)

    def test_other_goals_stay_increase(self):
        # A weight goal with no weight before its start uses the first one after: 90 < 95.
        self.assertEqual(DailyGoalRecord.objects.get(id=self.gain_id).direction, Direction.INCREASE)
        self.assertEqual(DailyGoalRecord.objects.get(id=self.steps_id).direction, Direction.INCREASE)
