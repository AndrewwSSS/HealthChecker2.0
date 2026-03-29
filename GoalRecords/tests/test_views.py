import datetime

from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account
from GoalRecords.models import DailyGoalRecord


class GoalListCreateViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com",
            password="password123",
        )
        self.client.force_authenticate(user=self.user)

    def test_create_goal(self):
        url = reverse("goals-list-create")
        data = {
            "goal_type": "calories",
            "target_value": 2000.0,
            "start_date": timezone.now().date().isoformat(),
        }
        response = self.client.post(url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(DailyGoalRecord.objects.count(), 1)
        self.assertTrue(response.data["is_active"])

    def test_create_duplicate_active_goal_returns_400(self):
        url = reverse("goals-list-create")
        data = {
            "goal_type": "calories",
            "target_value": 2000.0,
            "start_date": timezone.now().date().isoformat(),
        }
        self.client.post(url, data)
        response = self.client.post(url, {"goal_type": "calories", "target_value": 2500.0, "start_date": timezone.now().date().isoformat()})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_list_goals(self):
        DailyGoalRecord.objects.create(
            user=self.user,
            goal_type="calories",
            target_value=2000.0,
            start_date=timezone.now().date(),
        )
        url = reverse("goals-list-create")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 1)

    def test_list_filter_by_active(self):
        DailyGoalRecord.objects.create(
            user=self.user,
            goal_type="calories",
            target_value=2000.0,
            start_date=timezone.now().date(),
        )
        past = timezone.now().date() - datetime.timedelta(days=1)
        DailyGoalRecord.objects.create(
            user=self.user,
            goal_type="steps",
            target_value=10000.0,
            start_date=timezone.now().date() - datetime.timedelta(days=30),
            end_date=past,
        )
        url = reverse("goals-list-create") + "?is_active=true"
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 1)

    def test_requires_authentication(self):
        self.client.force_authenticate(user=None)
        url = reverse("goals-list-create")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


class GoalDetailViewTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com",
            password="password123",
        )
        self.client.force_authenticate(user=self.user)
        self.goal = DailyGoalRecord.objects.create(
            user=self.user,
            goal_type="calories",
            target_value=2000.0,
            start_date=timezone.now().date(),
        )

    def test_get_goal(self):
        url = reverse("goal-detail", kwargs={"goal_id": self.goal.id})
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["target_value"], 2000.0)

    def test_update_goal(self):
        url = reverse("goal-detail", kwargs={"goal_id": self.goal.id})
        response = self.client.put(url, {"target_value": 2500.0})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.goal.refresh_from_db()
        self.assertEqual(self.goal.target_value, 2500.0)

    def test_delete_goal(self):
        url = reverse("goal-detail", kwargs={"goal_id": self.goal.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(DailyGoalRecord.objects.count(), 0)

    def test_cannot_access_other_users_goal(self):
        other_user = Account.objects.create_user(
            username="other", email="other@example.com", password="pass123"
        )
        other_goal = DailyGoalRecord.objects.create(
            user=other_user,
            goal_type="water",
            target_value=2000.0,
            start_date=timezone.now().date(),
        )
        url = reverse("goal-detail", kwargs={"goal_id": other_goal.id})
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
