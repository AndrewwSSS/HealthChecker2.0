from unittest import mock

from django.db import IntegrityError
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from account.models import Account


class UserCreateApiTests(APITestCase):
    url = reverse("user-create")

    def setUp(self):
        Account.objects.create_user(username="taken", email="taken@example.com", password="Pass-12345")

    def test_creates_user(self):
        response = self.client.post(
            self.url, {"username": "newuser", "email": "new@example.com", "password": "Pass-12345"}
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(Account.objects.filter(username="newuser").exists())

    def test_duplicate_username_returns_field_error(self):
        response = self.client.post(
            self.url, {"username": "taken", "email": "other@example.com", "password": "Pass-12345"}
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("username", response.data)
        self.assertEqual(Account.objects.count(), 1)

    def test_duplicate_email_returns_field_error(self):
        response = self.client.post(
            self.url, {"username": "other", "email": "taken@example.com", "password": "Pass-12345"}
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", response.data)
        self.assertEqual(Account.objects.count(), 1)

    def test_duplicate_email_ignores_letter_case(self):
        response = self.client.post(
            self.url, {"username": "other", "email": "Taken@Example.com", "password": "Pass-12345"}
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", response.data)
        self.assertEqual(Account.objects.count(), 1)

    def test_database_conflict_returns_400_not_500(self):
        # Simulates two sign-ups with the same name at the same moment.
        with mock.patch("account.views.user_create", side_effect=IntegrityError):
            response = self.client.post(
                self.url, {"username": "racer", "email": "racer@example.com", "password": "Pass-12345"}
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("non_field_errors", response.data)


class UserAdminEndpointsTests(APITestCase):
    """Other users' data and accounts: staff only. Normal users use /me/."""

    def setUp(self):
        self.user = Account.objects.create_user(username="normal", email="normal@example.com", password="Pass-12345")
        self.other = Account.objects.create_user(username="other", email="other@example.com", password="Pass-12345")
        self.admin = Account.objects.create_user(
            username="admin", email="admin@example.com", password="Pass-12345", is_staff=True
        )

    def test_normal_user_cannot_list_users(self):
        self.client.force_authenticate(self.user)
        response = self.client.get(reverse("user-list"))
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_normal_user_cannot_check_if_email_exists(self):
        self.client.force_authenticate(self.user)
        response = self.client.get(reverse("user-list"), {"email": "other@example.com"})
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_normal_user_cannot_read_another_user(self):
        self.client.force_authenticate(self.user)
        response = self.client.get(reverse("user-detail", kwargs={"user_id": self.other.id}))
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_normal_user_cannot_rename_another_user(self):
        self.client.force_authenticate(self.user)
        response = self.client.post(
            reverse("user-update", kwargs={"user_id": self.other.id}), {"username": "hacked"}
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.other.refresh_from_db()
        self.assertEqual(self.other.username, "other")

    def test_anonymous_user_is_rejected(self):
        response = self.client.get(reverse("user-list"))
        self.assertIn(response.status_code, (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN))

    def test_admin_can_list_and_read_users(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.get(reverse("user-list")).status_code, status.HTTP_200_OK)
        response = self.client.get(reverse("user-detail", kwargs={"user_id": self.other.id}))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["email"], "other@example.com")


class UserMeApiTests(APITestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="me", email="me@example.com", password="Pass-12345", bio="Hello"
        )
        Account.objects.create_user(username="taken", email="taken@example.com", password="Pass-12345")
        self.client.force_authenticate(self.user)

    def update(self, data):
        return self.client.post(reverse("user-update-me"), data)

    def test_me_returns_bio(self):
        response = self.client.get(reverse("user-me"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["bio"], "Hello")

    def test_admin_detail_does_not_expose_bio(self):
        admin = Account.objects.create_user(
            username="admin", email="admin@example.com", password="Pass-12345", is_staff=True
        )
        self.client.force_authenticate(admin)
        response = self.client.get(reverse("user-detail", kwargs={"user_id": self.user.id}))
        self.assertNotIn("bio", response.data)

    def test_updates_username_email_and_bio(self):
        response = self.update({"username": "renamed", "email": "renamed@example.com", "bio": "New bio"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["bio"], "New bio")
        self.user.refresh_from_db()
        self.assertEqual(
            (self.user.username, self.user.email, self.user.bio),
            ("renamed", "renamed@example.com", "New bio"),
        )

    def test_can_clear_bio(self):
        response = self.update({"bio": ""})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertEqual(self.user.bio, "")

    def test_keeping_own_username_and_email_is_allowed(self):
        response = self.update({"username": "me", "email": "ME@example.com"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_taken_username_returns_field_error(self):
        response = self.update({"username": "taken"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("username", response.data)
        self.user.refresh_from_db()
        self.assertEqual(self.user.username, "me")

    def test_taken_email_ignores_letter_case(self):
        response = self.update({"email": "Taken@Example.com"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", response.data)

    def test_invalid_email_returns_field_error(self):
        response = self.update({"email": "not-an-email"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", response.data)

    def test_too_long_bio_and_username_are_rejected(self):
        response = self.update({"username": "x" * 21, "bio": "x" * 501})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("username", response.data)
        self.assertIn("bio", response.data)

    def test_database_conflict_returns_400_not_500(self):
        with mock.patch("account.views.user_update", side_effect=IntegrityError):
            response = self.update({"username": "racer"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("non_field_errors", response.data)

    def test_anonymous_user_cannot_update(self):
        self.client.force_authenticate(None)
        response = self.update({"username": "ghost"})
        self.assertIn(response.status_code, (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN))
