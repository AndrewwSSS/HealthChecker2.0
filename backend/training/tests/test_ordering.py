from django.test import TestCase

from account.models import Account
from training.models import Exercise, SavedTraining
from training.selectors import exercise_list, saved_training_list


class TrainingOrderingTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@example.com", password="pass")

    def test_exercises_are_ordered_by_name(self):
        squat = Exercise.objects.create(name="Squat")
        bench = Exercise.objects.create(name="Bench Press", owner=self.user)

        self.assertEqual(list(exercise_list(user=self.user)), [bench, squat])

    def test_saved_trainings_with_the_same_name_are_ordered_by_id_after_an_update(self):
        other = Account.objects.create_user(username="o", email="o@example.com", password="pass")
        first = SavedTraining.objects.create(user=self.user, name="Leg day")
        second = SavedTraining.objects.create(user=other, name="Leg day", is_public=True)

        first.save()

        self.assertEqual(list(saved_training_list(user=self.user)), [first, second])
