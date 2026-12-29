from datetime import timedelta

from django.test import TestCase
from django.utils import timezone

from account.models import Account
from meal.models import Meal, SavedMeal
from meal.selectors import meal_list, saved_meal_list


class MealOrderingTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@example.com", password="pass")

    def test_meals_are_ordered_by_date_then_id(self):
        noon = timezone.now().replace(day=15, hour=12)
        first = Meal.objects.create(user=self.user, date=noon)
        second = Meal.objects.create(user=self.user, date=noon)
        earlier = Meal.objects.create(user=self.user, date=noon - timedelta(days=1))

        first.save()

        self.assertEqual(list(meal_list(user=self.user)), [earlier, first, second])
        self.assertEqual(
            list(meal_list(user=self.user, filters={"date_from": earlier.date.date()})),
            [earlier, first, second],
        )

    def test_saved_meals_are_ordered_by_name(self):
        lunch = SavedMeal.objects.create(user=self.user, name="Lunch")
        breakfast = SavedMeal.objects.create(user=self.user, name="Breakfast")

        self.assertEqual(list(saved_meal_list(user=self.user)), [breakfast, lunch])
