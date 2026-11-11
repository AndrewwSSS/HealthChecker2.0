from io import StringIO

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase
from django.utils import timezone

from account.models import Account
from DailyMetrics.models import MeasurementType
from dish.models import Dish, Product
from GoalRecords.selectors import goal_statistics
from meal.models import Meal, SavedMeal
from training.models import Exercise, SavedTraining, Training


class SeedDemoTests(TestCase):
    """The test database starts empty, like a fresh clone of the project."""

    def _run(self, *args):
        out = StringIO()
        call_command("seed_demo", *args, stdout=out)
        return out.getvalue()

    def test_creates_the_demo_account_with_four_weeks_of_data(self):
        output = self._run()

        demo = Account.objects.get(username="demo")
        self.assertTrue(demo.check_password("Demo-pass-2026"))
        self.assertIn('Created the "demo" account', output)
        self.assertGreaterEqual(Meal.objects.filter(user=demo).count(), 28 * 3 - 1)
        self.assertGreaterEqual(Training.objects.filter(user=demo).count(), 12)
        self.assertEqual(Dish.objects.filter(owner=demo).count(), 4)
        self.assertTrue(SavedMeal.objects.filter(user=demo, name="Usual breakfast").exists())
        self.assertTrue(SavedTraining.objects.filter(user=demo, name="Upper body").exists())
        self.assertEqual(demo.daily_metrics_records.count(), 28)

    def test_loads_missing_system_data_from_the_fixtures(self):
        self._run()

        self.assertEqual(Product.objects.filter(owner__isnull=True).count(), 40)
        self.assertEqual(Exercise.objects.filter(owner__isnull=True).count(), 30)
        self.assertEqual(MeasurementType.objects.filter(owner__isnull=True).count(), 11)

    def test_todays_goals_show_every_status(self):
        self._run()

        stats = goal_statistics(user=Account.objects.get(username="demo"))["statistics"]
        status = {s["goal_type"]: s["status"] for s in stats}
        self.assertEqual(status["weight"], "in_progress")
        self.assertEqual(status["steps"], "achieved")
        self.assertEqual(status["calories"], "within_limit")
        self.assertEqual(status["water"], "in_progress")

    def test_today_has_a_training_and_cardio_has_its_exercise(self):
        self._run()

        demo = Account.objects.get(username="demo")
        self.assertTrue(Training.objects.filter(user=demo, started_at__date=timezone.localdate()).exists())
        for run in Training.objects.filter(user=demo, training_type=Training.RUNNING):
            self.assertEqual(run.training_exercises.count(), 1)

    def test_refuses_to_run_twice(self):
        self._run()
        meals = Meal.objects.count()

        with self.assertRaisesMessage(CommandError, 'The "demo" account already exists'):
            self._run()
        self.assertEqual(Meal.objects.count(), meals)

    def test_custom_password(self):
        self._run("--password", "Other-pass-456")

        self.assertTrue(Account.objects.get(username="demo").check_password("Other-pass-456"))
