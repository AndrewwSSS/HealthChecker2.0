from datetime import date, timedelta

from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
from DailyMetrics.models import DailyMetricsRecord, MeasurementType, MeasurementValue
from GoalRecords.models import DailyGoalRecord
from GoalRecords.selectors import goal_statistics
from dish.models import Product
from meal.models import Meal, MealProduct


class GoalStatisticsServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="testuser", email="test@example.com")
        self.today = timezone.now().date()
        self.product = Product.objects.create(
            name="Chicken", calories=200, proteins=40, fats=4, carbohydrates=0, owner=self.user
        )
        self.water_type = MeasurementType.objects.create(name="water", unit="ml", category="nutrition")
        self.steps_type = MeasurementType.objects.create(name="steps", unit="steps", category="activity")

    def _create_meal_with_product(self, grams=100):
        meal = Meal.objects.create(date=timezone.now(), user=self.user)
        MealProduct.objects.create(
            meal=meal, product=self.product, grams=grams,
            name_snapshot=self.product.name,
            calories_snapshot=self.product.calories,
            proteins_snapshot=self.product.proteins,
            fats_snapshot=self.product.fats,
            carbohydrates_snapshot=self.product.carbohydrates,
        )
        return meal

    def test_calories_goal_progress(self):
        DailyGoalRecord.objects.create(
            user=self.user, goal_type="calories", target_value=2000, start_date=self.today
        )
        self._create_meal_with_product(grams=500)  # 500g * 200cal/100g = 1000 cal
        result = goal_statistics(user=self.user, for_date=self.today)
        stat = result["statistics"][0]
        self.assertEqual(stat["goal_type"], "calories")
        self.assertEqual(stat["actual_value"], 1000.0)
        self.assertEqual(stat["target_value"], 2000)
        self.assertEqual(stat["progress_percent"], 50.0)

    def test_protein_goal_progress(self):
        DailyGoalRecord.objects.create(
            user=self.user, goal_type="protein", target_value=150, start_date=self.today
        )
        self._create_meal_with_product(grams=100)  # 100g * 40prot/100g = 40 prot
        result = goal_statistics(user=self.user, for_date=self.today)
        stat = result["statistics"][0]
        self.assertAlmostEqual(stat["actual_value"], 40.0)

    def test_water_goal_from_daily_metrics(self):
        DailyGoalRecord.objects.create(
            user=self.user, goal_type="water", target_value=2000, start_date=self.today
        )
        record = DailyMetricsRecord.objects.create(user=self.user, date=self.today)
        MeasurementValue.objects.create(record=record, measurement_type=self.water_type, value=1500)
        result = goal_statistics(user=self.user, for_date=self.today)
        stat = result["statistics"][0]
        self.assertEqual(stat["actual_value"], 1500.0)
        self.assertEqual(stat["progress_percent"], 75.0)

    def test_steps_goal_no_metrics_gives_zero(self):
        DailyGoalRecord.objects.create(
            user=self.user, goal_type="steps", target_value=10000, start_date=self.today
        )
        result = goal_statistics(user=self.user, for_date=self.today)
        stat = result["statistics"][0]
        self.assertEqual(stat["actual_value"], 0.0)
        self.assertEqual(stat["progress_percent"], 0.0)

    def test_inactive_goal_excluded(self):
        yesterday = self.today - timedelta(days=1)
        DailyGoalRecord.objects.create(
            user=self.user, goal_type="calories", target_value=2000,
            start_date=self.today - timedelta(days=10), end_date=yesterday
        )
        result = goal_statistics(user=self.user, for_date=self.today)
        self.assertEqual(len(result["statistics"]), 0)

    def test_multiple_goals(self):
        DailyGoalRecord.objects.create(
            user=self.user, goal_type="calories", target_value=2000, start_date=self.today
        )
        DailyGoalRecord.objects.create(
            user=self.user, goal_type="water", target_value=2000, start_date=self.today
        )
        result = goal_statistics(user=self.user, for_date=self.today)
        self.assertEqual(len(result["statistics"]), 2)

    def test_date_in_response(self):
        result = goal_statistics(user=self.user, for_date=self.today)
        self.assertEqual(result["date"], self.today)

    def test_multiple_meals_summed(self):
        DailyGoalRecord.objects.create(
            user=self.user, goal_type="calories", target_value=3000, start_date=self.today
        )
        self._create_meal_with_product(grams=100)  # 200 cal
        self._create_meal_with_product(grams=200)  # 400 cal
        result = goal_statistics(user=self.user, for_date=self.today)
        stat = result["statistics"][0]
        self.assertEqual(stat["actual_value"], 600.0)

    def _actual_nutrition(self):
        for goal_type in ["calories", "protein", "fats", "carbohydrates"]:
            DailyGoalRecord.objects.create(
                user=self.user, goal_type=goal_type, target_value=1000, start_date=self.today
            )
        result = goal_statistics(user=self.user, for_date=self.today)
        return {stat["goal_type"]: stat["actual_value"] for stat in result["statistics"]}

    def _add_ai_estimate(self, meal):
        meal.ai_calories = 600
        meal.ai_proteins = 30
        meal.ai_fats = 20
        meal.ai_carbohydrates = 70
        meal.save()

    def test_meal_with_only_an_ai_estimate_counts(self):
        self._add_ai_estimate(Meal.objects.create(date=timezone.now(), user=self.user))

        self.assertEqual(
            self._actual_nutrition(),
            {"calories": 600, "protein": 30, "fats": 20, "carbohydrates": 70},
        )

    def test_ai_estimate_is_added_to_the_products(self):
        self._add_ai_estimate(self._create_meal_with_product(grams=100))

        self.assertEqual(
            self._actual_nutrition(),
            {"calories": 800, "protein": 70, "fats": 24, "carbohydrates": 70},
        )

    def test_meal_without_an_ai_estimate_counts_only_products(self):
        self._create_meal_with_product(grams=100)

        self.assertEqual(
            self._actual_nutrition(),
            {"calories": 200, "protein": 40, "fats": 4, "carbohydrates": 0},
        )


class GoalStatisticsViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser", email="test@example.com", password="pass"
        )
        self.client.force_authenticate(user=self.user)
        self.today = timezone.now().date()

    def test_statistics_endpoint(self):
        DailyGoalRecord.objects.create(
            user=self.user, goal_type="calories", target_value=2000, start_date=self.today
        )
        url = reverse("goals-statistics")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("statistics", response.data)
        self.assertIn("date", response.data)
        self.assertEqual(len(response.data["statistics"]), 1)

    def test_statistics_with_date_param(self):
        yesterday = self.today - timedelta(days=1)
        DailyGoalRecord.objects.create(
            user=self.user, goal_type="calories", target_value=2000,
            start_date=self.today - timedelta(days=5),
        )
        url = reverse("goals-statistics")
        response = self.client.get(url, {"date": yesterday.isoformat()})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(str(response.data["date"]), str(yesterday))

    def test_statistics_unauthenticated(self):
        self.client.logout()
        url = reverse("goals-statistics")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
