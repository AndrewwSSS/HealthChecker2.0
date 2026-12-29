from django.test import TestCase

from account.models import Account
from GoalRecords.models import DailyGoalRecord
from GoalRecords.selectors import goal_list


class GoalOrderingTests(TestCase):
    def test_goals_keep_creation_order_after_an_update(self):
        user = Account.objects.create_user(username="u", email="u@example.com", password="pass")
        # Enough rows to fill a PostgreSQL page, so the updated row moves to another one.
        goals = DailyGoalRecord.objects.bulk_create(
            DailyGoalRecord(user=user, goal_type="calories", target_value=2000) for _ in range(300)
        )

        goals[0].save()

        self.assertEqual(list(goal_list(user=user)), goals)
        self.assertEqual(list(goal_list(user=user, filters={"is_active": True})), goals)
