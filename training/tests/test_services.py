from django.http import Http404
from django.test import TestCase
from rest_framework.exceptions import ValidationError

from account.models import Account
from training.models import Approach, Exercise, SavedTraining, Training, TrainingExercise
from training.services import (
    approach_create,
    approach_delete,
    approach_update,
    exercise_create,
    exercise_delete,
    exercise_update,
    saved_training_create_from_training,
    saved_training_delete,
    saved_training_update,
    training_add_exercise,
    training_create,
    training_create_from_saved,
    training_delete,
    training_remove_exercise,
    training_update,
)


class ExerciseServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")

    def test_create_own_exercise(self):
        ex = exercise_create(user=self.user, name="My Curl", uses_weight=True, uses_reps=True)
        self.assertEqual(ex.owner, self.user)

    def test_cannot_use_system_name(self):
        Exercise.objects.create(name="Squat")
        with self.assertRaises(ValidationError):
            exercise_create(user=self.user, name="Squat")

    def test_update_exercise(self):
        ex = exercise_create(user=self.user, name="Old Name")
        ex = exercise_update(exercise=ex, name="New Name", uses_weight=True)
        self.assertEqual(ex.name, "New Name")
        self.assertTrue(ex.uses_weight)

    def test_update_to_system_name_raises(self):
        Exercise.objects.create(name="Deadlift")
        ex = exercise_create(user=self.user, name="My Lift")
        with self.assertRaises(ValidationError):
            exercise_update(exercise=ex, name="Deadlift")

    def test_delete_own_exercise(self):
        ex = exercise_create(user=self.user, name="Temp")
        exercise_delete(exercise_id=ex.id, user=self.user)
        self.assertFalse(Exercise.objects.filter(id=ex.id).exists())

    def test_cannot_delete_system_exercise(self):
        system_ex = Exercise.objects.create(name="Pull-up")
        with self.assertRaises(Http404):
            exercise_delete(exercise_id=system_ex.id, user=self.user)


class TrainingServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")

    def test_create_training(self):
        t = training_create(user=self.user, training_type=Training.POWER)
        self.assertEqual(t.user, self.user)
        self.assertEqual(t.training_type, Training.POWER)

    def test_update_training(self):
        t = training_create(user=self.user)
        t = training_update(training=t, training_type=Training.RUNNING, duration_minutes=45)
        self.assertEqual(t.training_type, Training.RUNNING)
        self.assertEqual(t.duration_minutes, 45)

    def test_delete_training(self):
        t = training_create(user=self.user)
        training_delete(training_id=t.id, user=self.user)
        self.assertFalse(Training.objects.filter(id=t.id).exists())

    def test_other_user_cannot_delete_training(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        t = training_create(user=self.user)
        with self.assertRaises(Http404):
            training_delete(training_id=t.id, user=other)


class TrainingExerciseServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.training = training_create(user=self.user)
        self.exercise = Exercise.objects.create(name="Bench Press", uses_weight=True, uses_reps=True)

    def test_add_system_exercise(self):
        te = training_add_exercise(training=self.training, exercise_id=self.exercise.id, user=self.user)
        self.assertEqual(te.exercise, self.exercise)
        self.assertEqual(te.exercise_name_snapshot, "Bench Press")

    def test_add_own_exercise(self):
        own_ex = exercise_create(user=self.user, name="My Move")
        te = training_add_exercise(training=self.training, exercise_id=own_ex.id, user=self.user)
        self.assertEqual(te.exercise, own_ex)

    def test_cannot_add_other_users_exercise(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        other_ex = exercise_create(user=other, name="Private Move")
        with self.assertRaises(Http404):
            training_add_exercise(training=self.training, exercise_id=other_ex.id, user=self.user)

    def test_remove_exercise(self):
        te = training_add_exercise(training=self.training, exercise_id=self.exercise.id, user=self.user)
        training_remove_exercise(training_exercise_id=te.id, user=self.user)
        self.assertFalse(TrainingExercise.objects.filter(id=te.id).exists())


class ApproachServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.training = training_create(user=self.user)
        exercise = Exercise.objects.create(name="Squat", uses_weight=True, uses_reps=True)
        self.te = training_add_exercise(training=self.training, exercise_id=exercise.id, user=self.user)

    def test_create_approach_defaults_incomplete(self):
        a = approach_create(training_exercise=self.te, weight=100.0, reps=5)
        self.assertFalse(a.is_complete)
        self.assertEqual(a.weight, 100.0)
        self.assertEqual(a.reps, 5)

    def test_update_approach_mark_complete(self):
        a = approach_create(training_exercise=self.te, reps=10)
        a = approach_update(approach=a, is_complete=True)
        self.assertTrue(a.is_complete)

    def test_update_approach_weight(self):
        a = approach_create(training_exercise=self.te, weight=80.0, reps=8)
        a = approach_update(approach=a, weight=90.0)
        self.assertEqual(a.weight, 90.0)

    def test_delete_approach(self):
        a = approach_create(training_exercise=self.te, reps=5)
        approach_delete(approach_id=a.id, user=self.user)
        self.assertFalse(Approach.objects.filter(id=a.id).exists())


class SavedTrainingServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.training = training_create(user=self.user)
        exercise = Exercise.objects.create(name="Deadlift", uses_weight=True, uses_reps=True)
        te = training_add_exercise(training=self.training, exercise_id=exercise.id, user=self.user)
        approach_create(training_exercise=te, weight=120.0, reps=3)
        approach_create(training_exercise=te, weight=140.0, reps=1)

    def test_save_training(self):
        saved = saved_training_create_from_training(training=self.training, name="Heavy Day", user=self.user)
        self.assertEqual(saved.user, self.user)
        self.assertEqual(saved.name, "Heavy Day")
        self.assertEqual(saved.saved_exercises.count(), 1)
        self.assertEqual(saved.saved_exercises.first().saved_approaches.count(), 2)

    def test_duplicate_name_raises(self):
        saved_training_create_from_training(training=self.training, name="Heavy Day", user=self.user)
        with self.assertRaises(ValidationError):
            saved_training_create_from_training(training=self.training, name="Heavy Day", user=self.user)

    def test_update_saved_training(self):
        saved = saved_training_create_from_training(training=self.training, name="Old Name", user=self.user)
        saved = saved_training_update(saved_training=saved, name="New Name", is_public=True)
        self.assertEqual(saved.name, "New Name")
        self.assertTrue(saved.is_public)

    def test_delete_saved_training(self):
        saved = saved_training_create_from_training(training=self.training, name="Plan", user=self.user)
        saved_training_delete(saved_training_id=saved.id, user=self.user)
        self.assertFalse(SavedTraining.objects.filter(id=saved.id).exists())

    def test_load_saved_training_creates_new_training(self):
        saved = saved_training_create_from_training(training=self.training, name="Plan", user=self.user)
        new_training = training_create_from_saved(saved_training_id=saved.id, user=self.user)
        self.assertNotEqual(new_training.id, self.training.id)
        self.assertEqual(new_training.training_exercises.count(), 1)
        te = new_training.training_exercises.first()
        self.assertEqual(te.approaches.count(), 2)

    def test_load_from_saved_approaches_are_incomplete(self):
        saved = saved_training_create_from_training(training=self.training, name="Plan", user=self.user)
        new_training = training_create_from_saved(saved_training_id=saved.id, user=self.user)
        for te in new_training.training_exercises.all():
            for approach in te.approaches.all():
                self.assertFalse(approach.is_complete)

    def test_load_public_saved_training_by_other_user(self):
        saved = saved_training_create_from_training(training=self.training, name="Plan", user=self.user)
        saved_training_update(saved_training=saved, is_public=True)
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        new_training = training_create_from_saved(saved_training_id=saved.id, user=other)
        self.assertEqual(new_training.user, other)

    def test_cannot_load_private_saved_training_by_other_user(self):
        saved = saved_training_create_from_training(training=self.training, name="Plan", user=self.user)
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        with self.assertRaises(Http404):
            training_create_from_saved(saved_training_id=saved.id, user=other)
