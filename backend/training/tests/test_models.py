from django.db import IntegrityError
from django.test import TestCase

from account.models import Account
from training.models import Exercise, SavedTraining, Training


class ExerciseModelTests(TestCase):
    def test_system_exercise_has_no_owner(self):
        ex = Exercise.objects.create(name="Squat", uses_weight=True, uses_reps=True)
        self.assertIsNone(ex.owner)

    def test_system_exercise_name_unique(self):
        Exercise.objects.create(name="Bench Press")
        with self.assertRaises(IntegrityError):
            Exercise.objects.create(name="Bench Press")

    def test_user_exercise_name_unique_per_user(self):
        user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        Exercise.objects.create(name="My Exercise", owner=user)
        with self.assertRaises(IntegrityError):
            Exercise.objects.create(name="My Exercise", owner=user)

    def test_two_users_can_have_same_name(self):
        u1 = Account.objects.create_user(username="u1", email="u1@t.com", password="pass")
        u2 = Account.objects.create_user(username="u2", email="u2@t.com", password="pass")
        Exercise.objects.create(name="My Exercise", owner=u1)
        Exercise.objects.create(name="My Exercise", owner=u2)
        self.assertEqual(Exercise.objects.filter(name="My Exercise").count(), 2)


class TrainingModelTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")

    def test_default_training_type_is_other(self):
        t = Training.objects.create(user=self.user)
        self.assertEqual(t.training_type, Training.OTHER)

    def test_started_at_defaults_to_now(self):
        t = Training.objects.create(user=self.user)
        self.assertIsNotNone(t.started_at)

    def test_duration_minutes_optional(self):
        t = Training.objects.create(user=self.user)
        self.assertIsNone(t.duration_minutes)


class SavedTrainingModelTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")

    def test_unique_name_per_user(self):
        SavedTraining.objects.create(user=self.user, name="My Plan")
        with self.assertRaises(IntegrityError):
            SavedTraining.objects.create(user=self.user, name="My Plan")

    def test_different_users_can_share_name(self):
        u2 = Account.objects.create_user(username="u2", email="u2@t.com", password="pass")
        SavedTraining.objects.create(user=self.user, name="Plan A")
        SavedTraining.objects.create(user=u2, name="Plan A")
        self.assertEqual(SavedTraining.objects.filter(name="Plan A").count(), 2)

    def test_is_public_defaults_false(self):
        st = SavedTraining.objects.create(user=self.user, name="Plan")
        self.assertFalse(st.is_public)
