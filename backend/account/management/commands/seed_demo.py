"""Creates a demo account with four weeks of realistic data (for screenshots and trying the app).

    python manage.py seed_demo            # or: make demo
    python manage.py seed_demo --password "My-own-pass-123"

For local use only. Loads the system products, exercises and measurement types
from backend/fixtures/ first if they're missing. Refuses to run twice: delete the
"demo" account's data by hand if you want to start over.
"""

import random
from datetime import datetime, time, timedelta

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from account.models import Account
from account.services import user_create
from DailyMetrics.models import MeasurementType
from DailyMetrics.services import daily_metrics_update
from dish.models import Product
from dish.services import dish_create, product_create
from GoalRecords.models import DailyGoalRecord
from GoalRecords.services import goal_create
from meal.models import MealType
from meal.services import meal_add_dish, meal_add_product, meal_create, saved_meal_create_from_meal
from training.models import Exercise, Training
from training.services import (
    approach_create,
    approach_update,
    saved_training_create_from_training,
    training_add_exercise,
    training_create,
)

USERNAME = "demo"
DEFAULT_PASSWORD = "Demo-pass-2026"
DAYS = 28

SYSTEM_FIXTURES = [
    (MeasurementType, "measurement_types"),
    (Product, "products"),
    (Exercise, "exercises"),
]

# Breakfast, lunch, dinner options: (system product name or own dish name, grams).
BREAKFASTS = [
    [("Oatmeal with berries", 320), ("Average Greek Yogurt", 150)],
    [("Average Egg", 120), ("Average Whole Wheat Bread", 70), ("Average Avocado", 60)],
    [("Oatmeal with berries", 300), ("Average Banana", 120)],
]
LUNCHES = [
    [("Chicken rice bowl", 420)],
    [("Average Salmon", 160), ("Average Sweet Potato", 220), ("Average Broccoli", 120)],
    [("Greek salad", 300), ("Average Whole Wheat Bread", 60), ("Average Tuna (canned)", 100)],
]
DINNERS = [
    [("Average Turkey Breast", 180), ("Average Brown Rice (cooked)", 180), ("Average Spinach", 80)],
    [("Lentil soup", 400), ("Average Whole Wheat Bread", 50)],
    [("Average Beef (lean)", 150), ("Average Potato", 250), ("Greek salad", 200)],
    [("Average Pasta (cooked)", 220), ("Average Chicken Breast", 150), ("Average Tomato", 120)],
]
SNACKS = [
    [("Average Apple", 180), ("Average Almonds", 30)],
    [("Average Greek Yogurt", 170), ("Average Blueberry", 80)],
    [("Average Banana", 120), ("Average Peanut Butter", 20)],
]

# Own dishes: nutrition per 100 g, ingredients are system products.
DISHES = [
    {
        "name": "Oatmeal with berries",
        "description": "Oats cooked in milk, topped with blueberries and a little honey.",
        "receipt": "Cook 60 g oats in 200 ml milk for 5 minutes. Top with berries and honey.",
        "calories": 128, "proteins": 5, "fats": 4, "carbohydrates": 19,
        "ingredients": ["Average Oats (dry)", "Average Milk (whole)", "Average Blueberry", "Average Honey"],
    },
    {
        "name": "Chicken rice bowl",
        "description": "Grilled chicken, rice, bell pepper and cucumber.",
        "receipt": "Grill the chicken, slice the vegetables, serve on warm rice.",
        "calories": 146, "proteins": 13, "fats": 3, "carbohydrates": 17,
        "ingredients": ["Average Chicken Breast", "Average White Rice (cooked)", "Average Bell Pepper", "Average Cucumber"],
    },
    {
        "name": "Greek salad",
        "description": "Tomato, cucumber, bell pepper and olive oil.",
        "receipt": "Chop the vegetables, dress with olive oil and a pinch of salt.",
        "calories": 92, "proteins": 2, "fats": 7, "carbohydrates": 5,
        "ingredients": ["Average Tomato", "Average Cucumber", "Average Bell Pepper", "Average Olive Oil"],
    },
    {
        "name": "Lentil soup",
        "description": "Red lentils with carrot and tomato.",
        "receipt": "Simmer lentils with diced carrot and tomato for 25 minutes, then blend half.",
        "calories": 84, "proteins": 6, "fats": 1, "carbohydrates": 13,
        "ingredients": ["Average Lentils (cooked)", "Average Carrot", "Average Tomato"],
    },
]

# Strength days alternate between these: (exercise, start weight kg or None, reps or seconds).
UPPER_BODY = [("Bench Press", 60, 8), ("Barbell Row", 55, 10), ("Overhead Press", 35, 8), ("Pull-up", None, 8)]
LOWER_BODY = [("Squat", 80, 6), ("Romanian Deadlift", 70, 8), ("Lunge", 20, 10), ("Plank", None, 60)]


class Command(BaseCommand):
    help = "Create a 'demo' account with four weeks of realistic data (local use only)."

    def add_arguments(self, parser):
        parser.add_argument("--password", default=DEFAULT_PASSWORD, help="Password for the demo account.")

    def handle(self, *args, password, **options):
        if Account.objects.filter(username=USERNAME).exists():
            raise CommandError(f'The "{USERNAME}" account already exists, so nothing was changed.')

        self.rng = random.Random(2026)  # same data on every run
        self.today = timezone.localdate()
        with transaction.atomic():
            self._load_missing_system_data()
            self.user = user_create(username=USERNAME, email="demo@example.com", password=password)
            self.foods = self._create_foods()
            self._create_meals()
            self._create_metrics()
            self._create_trainings()
            self._create_goals()

        self.stdout.write(self.style.SUCCESS(
            f'Created the "{USERNAME}" account with {DAYS} days of data. '
            f'Log in with username "{USERNAME}" and password "{password}".'
        ))

    # --- helpers ---

    def _day(self, days_ago: int):
        return self.today - timedelta(days=days_ago)

    def _at(self, day, hour: int, minute: int = 0):
        return datetime.combine(day, time(hour, minute), tzinfo=timezone.get_current_timezone())

    def _load_missing_system_data(self):
        for model, fixture in SYSTEM_FIXTURES:
            if not model.objects.filter(owner__isnull=True).exists():
                call_command("loaddata", settings.BASE_DIR / "fixtures" / f"{fixture}.json", verbosity=0)

    # --- data ---

    def _create_foods(self) -> dict:
        """Name -> ("product" | "dish", id) for everything meals can use."""
        foods = {p.name: ("product", p.id) for p in Product.objects.filter(owner__isnull=True)}
        for item in DISHES:
            data = {k: v for k, v in item.items() if k != "ingredients"}
            data["product_ids"] = [foods[name][1] for name in item["ingredients"]]
            dish = dish_create(data=data, user=self.user)
            foods[dish.name] = ("dish", dish.id)
        product = product_create(
            data={
                "name": "Protein bar", "description": "Chocolate whey protein bar, 60 g.",
                "calories": 360, "proteins": 33, "fats": 12, "carbohydrates": 30,
            },
            user=self.user,
        )
        foods[product.name] = ("product", product.id)
        return foods

    def _add_meal(self, day, meal_type, hour, items):
        meal = meal_create(user=self.user, date=self._at(day, hour, self.rng.choice([0, 15, 30, 45])), meal_type=meal_type)
        for name, grams in items:
            kind, food_id = self.foods[name]
            grams = round(grams * self.rng.uniform(0.9, 1.1))
            add = meal_add_product if kind == "product" else meal_add_dish
            add(meal.id, food_id, grams, user=self.user)
        return meal

    def _create_meals(self):
        for days_ago in range(DAYS - 1, -1, -1):
            day = self._day(days_ago)
            breakfast = self._add_meal(day, MealType.BREAKFAST, 8, self.rng.choice(BREAKFASTS))
            if days_ago == DAYS - 1:
                saved_meal_create_from_meal(meal=breakfast, name="Usual breakfast", user=self.user)
            self._add_meal(day, MealType.LUNCH, 13, self.rng.choice(LUNCHES))
            if days_ago == 0:
                break  # today so far: breakfast and lunch
            self._add_meal(day, MealType.DINNER, 19, self.rng.choice(DINNERS))
            if self.rng.random() < 0.6:
                snack = self.rng.choice(SNACKS + [[("Protein bar", 60)]])
                self._add_meal(day, MealType.SNACK, 16, snack)

    def _create_metrics(self):
        for days_ago in range(DAYS - 1, -1, -1):
            progress = (DAYS - 1 - days_ago) / (DAYS - 1)  # 0 → 1 over the four weeks
            data = {
                "weight": round(86.0 - 3.6 * progress + self.rng.uniform(-0.3, 0.3), 1),
                "steps": self.rng.randint(6500, 12500),
                "water": self.rng.choice([1500, 1750, 2000, 2250, 2500, 2750]),
            }
            if days_ago % 7 == 0:  # weekly body measurements
                data.update({
                    "body_fat": round(22.5 - 1.8 * progress, 1),
                    "waist": round(92.0 - 3.0 * progress, 1),
                    "chest": round(104.0 - 0.8 * progress, 1),
                })
            if days_ago == 0:  # today, so far
                data.update({"steps": 11240, "water": 1750})
            daily_metrics_update(date=self._day(days_ago), user=self.user, data=data)

    def _strength_training(self, day, plan, week):
        training = training_create(
            user=self.user, training_type=Training.POWER, started_at=self._at(day, 18), duration_minutes=60,
        )
        for name, start_weight, amount in plan:
            exercise = Exercise.objects.get(owner__isnull=True, name=name)
            item = training_add_exercise(training=training, exercise_id=exercise.id, user=self.user)
            for _ in range(3):
                if name == "Plank":
                    approach = approach_create(training_exercise=item, duration_seconds=amount + 10 * week)
                else:
                    weight = start_weight + 2.5 * week if start_weight else None
                    approach = approach_create(training_exercise=item, weight=weight, reps=amount)
                approach_update(approach=approach, is_complete=True)
        return training

    def _cardio(self, day, training_type, exercise_name, hour, minutes, minute=0):
        """A run, walk or similar: one exercise with one timed set."""
        training = training_create(
            user=self.user, training_type=training_type, started_at=self._at(day, hour, minute), duration_minutes=minutes,
        )
        exercise = Exercise.objects.get(owner__isnull=True, name=exercise_name)
        item = training_add_exercise(training=training, exercise_id=exercise.id, user=self.user)
        approach = approach_create(training_exercise=item, duration_seconds=minutes * 60)
        approach_update(approach=approach, is_complete=True)
        return training

    def _create_trainings(self):
        upper = True
        for days_ago in range(DAYS - 1, -1, -1):
            day = self._day(days_ago)
            week = (DAYS - 1 - days_ago) // 7
            weekday = day.weekday()
            if weekday in (0, 3):  # Monday, Thursday: strength, upper and lower body in turn
                training = self._strength_training(day, UPPER_BODY if upper else LOWER_BODY, week)
                if upper and week == 0:
                    saved_training_create_from_training(training=training, name="Upper body", user=self.user)
                upper = not upper
            elif weekday == 5:  # Saturday: a longer run every week
                self._cardio(day, Training.RUNNING, "Running", 9, 40 + 5 * week)
            elif weekday == 2:  # Wednesday: yoga
                training_create(
                    user=self.user, training_type=Training.YOGA, started_at=self._at(day, 7, 30), duration_minutes=45,
                )
        # The dashboard should show a training today: a morning walk on rest days.
        if not Training.objects.filter(user=self.user, started_at__date=self.today).exists():
            self._cardio(self.today, Training.WALKING, "Walking", 7, 35)

    def _create_goals(self):
        start = self._day(DAYS - 1)
        Direction = DailyGoalRecord.Direction
        goals = [
            ("Get down to 78 kg", "weight", Direction.DECREASE, 78, 86.0),
            ("10,000 steps a day", "steps", Direction.INCREASE, 10000, None),
            ("Stay under 2,300 kcal", "calories", Direction.LIMIT, 2300, None),
            ("140 g of protein", "protein", Direction.INCREASE, 140, None),
            ("Drink 2.5 litres", "water", Direction.INCREASE, 2500, None),
        ]
        for name, goal_type, direction, target, start_value in goals:
            goal_create(
                user=self.user, name=name, goal_type=goal_type, direction=direction,
                target_value=target, start_value=start_value, start_date=start,
            )
