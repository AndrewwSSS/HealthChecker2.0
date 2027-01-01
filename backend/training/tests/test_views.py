from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
from training.models import Exercise, SavedTraining, Training, TrainingExercise
from training.services import (
    approach_create,
    saved_training_create_from_training,
    training_add_exercise,
    training_create,
)


class ExerciseViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)
        self.system_ex = Exercise.objects.create(name="Bench Press", uses_weight=True, uses_reps=True)

    def test_list_includes_system_and_own(self):
        Exercise.objects.create(name="My Exercise", owner=self.user)
        response = self.client.get(reverse("exercise-list-create"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 2)

    def test_list_excludes_other_users_exercises(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        Exercise.objects.create(name="Private", owner=other)
        response = self.client.get(reverse("exercise-list-create"))
        self.assertEqual(response.data["count"], 1)

    def test_create_exercise(self):
        data = {"name": "Cable Fly", "uses_weight": True, "uses_reps": True}
        response = self.client.post(reverse("exercise-list-create"), data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertFalse(response.data["is_system"])

    def test_cannot_create_with_system_name(self):
        data = {"name": "Bench Press"}
        response = self.client.post(reverse("exercise-list-create"), data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_update_own_exercise(self):
        ex = Exercise.objects.create(name="Old", owner=self.user)
        url = reverse("exercise-detail", kwargs={"exercise_id": ex.id})
        response = self.client.put(url, {"name": "New"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        ex.refresh_from_db()
        self.assertEqual(ex.name, "New")

    def test_cannot_update_system_exercise(self):
        url = reverse("exercise-detail", kwargs={"exercise_id": self.system_ex.id})
        response = self.client.put(url, {"name": "Hacked"})
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_delete_own_exercise(self):
        ex = Exercise.objects.create(name="Temp", owner=self.user)
        url = reverse("exercise-detail", kwargs={"exercise_id": ex.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

    def test_unauthenticated_returns_401(self):
        self.client.force_authenticate(user=None)
        response = self.client.get(reverse("exercise-list-create"))
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


class TrainingViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)

    def test_create_training(self):
        data = {"training_type": "power"}
        response = self.client.post(reverse("training-list-create"), data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["training_type"], "power")

    def test_create_training_with_duration(self):
        data = {"training_type": "running", "duration_minutes": 30}
        response = self.client.post(reverse("training-list-create"), data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["duration_minutes"], 30)

    def test_list_own_trainings(self):
        training_create(user=self.user, training_type=Training.POWER)
        training_create(user=self.user, training_type=Training.RUNNING)
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        training_create(user=other)
        response = self.client.get(reverse("training-list-create"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 2)

    def test_retrieve_training(self):
        t = training_create(user=self.user, training_type=Training.SWIMMING)
        url = reverse("training-detail", kwargs={"training_id": t.id})
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["training_type"], "swimming")

    def test_cannot_retrieve_other_users_training(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        t = training_create(user=other)
        url = reverse("training-detail", kwargs={"training_id": t.id})
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_update_training(self):
        t = training_create(user=self.user)
        url = reverse("training-detail", kwargs={"training_id": t.id})
        response = self.client.put(url, {"training_type": "yoga", "duration_minutes": 60})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["training_type"], "yoga")

    def test_delete_training(self):
        t = training_create(user=self.user)
        url = reverse("training-detail", kwargs={"training_id": t.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Training.objects.filter(id=t.id).exists())


class TrainingExerciseViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)
        self.training = training_create(user=self.user)
        self.exercise = Exercise.objects.create(name="Squat", uses_weight=True, uses_reps=True)

    def test_add_exercise_to_training(self):
        url = reverse("training-exercise-add", kwargs={"training_id": self.training.id})
        response = self.client.post(url, {"exercise_id": self.exercise.id})
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["exercise_name_snapshot"], "Squat")

    def test_remove_exercise_from_training(self):
        te = training_add_exercise(training=self.training, exercise_id=self.exercise.id, user=self.user)
        url = reverse("training-exercise-delete", kwargs={"training_id": self.training.id, "te_id": te.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(TrainingExercise.objects.filter(id=te.id).exists())


class ApproachViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)
        self.training = training_create(user=self.user)
        exercise = Exercise.objects.create(name="Deadlift", uses_weight=True, uses_reps=True)
        self.te = training_add_exercise(training=self.training, exercise_id=exercise.id, user=self.user)

    def test_create_approach(self):
        url = reverse("approach-create", kwargs={"training_id": self.training.id, "te_id": self.te.id})
        response = self.client.post(url, {"weight": 140.0, "reps": 3})
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertFalse(response.data["is_complete"])
        self.assertEqual(response.data["weight"], 140.0)

    def test_update_approach_mark_complete(self):
        a = approach_create(training_exercise=self.te, weight=100.0, reps=5)
        url = reverse("approach-detail", kwargs={"approach_id": a.id})
        response = self.client.put(url, {"is_complete": True})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["is_complete"])

    def test_delete_approach(self):
        a = approach_create(training_exercise=self.te, reps=5)
        url = reverse("approach-detail", kwargs={"approach_id": a.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

    def test_cannot_update_other_users_approach(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        a = approach_create(training_exercise=self.te, reps=5)
        self.client.force_authenticate(user=other)
        url = reverse("approach-detail", kwargs={"approach_id": a.id})
        response = self.client.put(url, {"is_complete": True})
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


class SavedTrainingViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)
        self.training = training_create(user=self.user)
        exercise = Exercise.objects.create(name="Bench Press", uses_weight=True, uses_reps=True)
        te = training_add_exercise(training=self.training, exercise_id=exercise.id, user=self.user)
        approach_create(training_exercise=te, weight=80.0, reps=8)

    def test_save_training(self):
        url = reverse("saved-training-list-create")
        data = {"training_id": self.training.id, "name": "Push Day"}
        response = self.client.post(url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["name"], "Push Day")
        self.assertTrue(response.data["is_own"])

    def test_list_includes_own_and_public(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        other_training = training_create(user=other)
        public = saved_training_create_from_training(training=other_training, name="Public Plan", user=other)
        public.is_public = True
        public.save()
        saved_training_create_from_training(training=self.training, name="My Plan", user=self.user)
        response = self.client.get(reverse("saved-training-list-create"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 2)

    def test_list_marks_only_own_templates_as_own(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        public = saved_training_create_from_training(
            training=training_create(user=other), name="Public Plan", user=other
        )
        public.is_public = True
        public.save()
        saved_training_create_from_training(training=self.training, name="My Plan", user=self.user)

        response = self.client.get(reverse("saved-training-list-create"))

        self.assertEqual(
            {t["name"]: t["is_own"] for t in response.data["results"]},
            {"My Plan": True, "Public Plan": False},
        )

    def test_list_excludes_private_other_users(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        other_training = training_create(user=other)
        saved_training_create_from_training(training=other_training, name="Private Plan", user=other)
        saved_training_create_from_training(training=self.training, name="My Plan", user=self.user)
        response = self.client.get(reverse("saved-training-list-create"))
        self.assertEqual(response.data["count"], 1)

    def test_update_saved_training(self):
        saved = saved_training_create_from_training(training=self.training, name="Plan A", user=self.user)
        url = reverse("saved-training-detail", kwargs={"saved_training_id": saved.id})
        response = self.client.put(url, {"name": "Plan B", "is_public": True})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["name"], "Plan B")
        self.assertTrue(response.data["is_public"])

    def test_delete_saved_training(self):
        saved = saved_training_create_from_training(training=self.training, name="Plan", user=self.user)
        url = reverse("saved-training-detail", kwargs={"saved_training_id": saved.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(SavedTraining.objects.filter(id=saved.id).exists())

    def test_load_saved_training(self):
        saved = saved_training_create_from_training(training=self.training, name="Plan", user=self.user)
        url = reverse("saved-training-load", kwargs={"saved_training_id": saved.id})
        response = self.client.post(url, {"training_type": "power"})
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertNotEqual(response.data["id"], self.training.id)
        self.assertEqual(len(response.data["training_exercises"]), 1)
        approach = response.data["training_exercises"][0]["approaches"][0]
        self.assertFalse(approach["is_complete"])

    def test_cannot_delete_other_users_saved_training(self):
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        other_training = training_create(user=other)
        saved = saved_training_create_from_training(training=other_training, name="Their Plan", user=other)
        self.client.force_authenticate(user=self.user)
        url = reverse("saved-training-detail", kwargs={"saved_training_id": saved.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


class TrainingListFilterTests(APITestCase):
    def setUp(self):
        from datetime import datetime, timezone
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)
        at = lambda d, h: datetime(2026, 11, d, h, 0, tzinfo=timezone.utc)  # noqa: E731
        self.run_9 = training_create(user=self.user, training_type=Training.RUNNING, started_at=at(9, 7))
        self.power_10 = training_create(user=self.user, training_type=Training.POWER, started_at=at(10, 18))
        self.run_10 = training_create(user=self.user, training_type=Training.RUNNING, started_at=at(10, 6))
        other = Account.objects.create_user(username="o", email="o@t.com", password="pass")
        training_create(user=other, training_type=Training.RUNNING, started_at=at(10, 8))

    def ids(self, **params):
        response = self.client.get(reverse("training-list-create"), params)
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        return [t["id"] for t in response.data["results"]]

    def test_newest_first_by_default(self):
        self.assertEqual(self.ids(), [self.power_10.id, self.run_10.id, self.run_9.id])

    def test_oldest_first(self):
        self.assertEqual(self.ids(ordering="oldest"), [self.run_9.id, self.run_10.id, self.power_10.id])

    def test_filter_by_type(self):
        self.assertEqual(self.ids(training_type="running"), [self.run_10.id, self.run_9.id])

    def test_filter_by_time_range(self):
        # The client sends its own local day; here: Nov 10 from 05:00 to 12:00 UTC.
        ids = self.ids(started_from="2026-11-10T05:00:00Z", started_to="2026-11-10T12:00:00Z")
        self.assertEqual(ids, [self.run_10.id])

    def test_filters_combine_with_paging(self):
        response = self.client.get(reverse("training-list-create"), {"training_type": "running", "limit": 1, "offset": 1})
        self.assertEqual(response.data["count"], 2)
        self.assertEqual([t["id"] for t in response.data["results"]], [self.run_9.id])

    def test_bad_filter_values_return_400(self):
        for params in ({"training_type": "dance"}, {"started_from": "yesterday"}, {"ordering": "random"}):
            with self.subTest(params):
                response = self.client.get(reverse("training-list-create"), params)
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class ExerciseDuplicateNameTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="u", email="u@t.com", password="pass")
        self.client.force_authenticate(user=self.user)

    def test_create_exercise_with_taken_own_name(self):
        Exercise.objects.create(name="My Squat", owner=self.user)

        response = self.client.post(reverse("exercise-list-create"), {"name": "My Squat"})

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("name", response.data)

    def test_rename_exercise_to_taken_own_name(self):
        Exercise.objects.create(name="My Squat", owner=self.user)
        lunge = Exercise.objects.create(name="My Lunge", owner=self.user)

        response = self.client.put(reverse("exercise-detail", args=[lunge.id]), {"name": "My Squat"})

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("name", response.data)
