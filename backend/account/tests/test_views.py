from unittest import mock

from django.db import IntegrityError
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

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

    def test_weak_passwords_are_rejected(self):
        weak = {
            "short": "Ab1-xyz",
            "common": "password123",
            "numeric": "8264019375",
            "like the username": "strongname1",
        }
        for reason, password in weak.items():
            with self.subTest(reason):
                response = self.client.post(
                    self.url, {"username": "strongname1", "email": "s@example.com", "password": password}
                )
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn("password", response.data)
        self.assertFalse(Account.objects.filter(username="strongname1").exists())

    def test_password_spaces_are_kept(self):
        # Login does not trim the password, so sign-up must not trim it either.
        self.client.post(self.url, {"username": "spaces", "email": "sp@example.com", "password": " Pass-12345 "})
        self.assertTrue(Account.objects.get(username="spaces").check_password(" Pass-12345 "))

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

    def test_admin_rename_to_taken_username_returns_400(self):
        self.client.force_authenticate(self.admin)

        response = self.client.post(reverse("user-update", args=[self.other.id]), {"username": "normal"})

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("username", response.data)
        self.other.refresh_from_db()
        self.assertEqual(self.other.username, "other")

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


class UserUpdatePasswordApiTests(APITestCase):
    url = reverse("user-update-password")

    def setUp(self):
        self.user = Account.objects.create_user(username="me", email="me@example.com", password="Old-pass-123")
        self.client.force_authenticate(self.user)

    def test_changes_password(self):
        response = self.client.post(self.url, {"current_password": "Old-pass-123", "new_password": "New-pass-456"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("New-pass-456"))

    def test_wrong_current_password_is_rejected(self):
        response = self.client.post(self.url, {"current_password": "wrong", "new_password": "New-pass-456"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("Old-pass-123"))

    def test_weak_new_password_is_rejected(self):
        for password in ("1", "password123", "me@example.com"):
            with self.subTest(password):
                response = self.client.post(self.url, {"current_password": "Old-pass-123", "new_password": password})
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn("new_password", response.data)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("Old-pass-123"))


class TokenTests(APITestCase):
    """The frontend relies on this: short access tokens and a new refresh token on each refresh."""

    def setUp(self):
        Account.objects.create_user(username="u", email="u@t.com", password="Pass-12345")
        response = self.client.post(reverse("token_obtain_pair"), {"username": "u", "password": "Pass-12345"})
        self.tokens = response.data

    def test_access_token_lasts_15_minutes(self):
        token = AccessToken(self.tokens["access"])

        self.assertEqual(token["exp"] - token["iat"], 15 * 60)

    def test_refresh_returns_a_new_working_refresh_token(self):
        response = self.client.post(reverse("token_refresh"), {"refresh": self.tokens["refresh"]})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertNotEqual(response.data["refresh"], self.tokens["refresh"])
        again = self.client.post(reverse("token_refresh"), {"refresh": response.data["refresh"]})
        self.assertEqual(again.status_code, status.HTTP_200_OK)

    def test_old_refresh_token_is_rejected_after_a_refresh(self):
        self.client.post(reverse("token_refresh"), {"refresh": self.tokens["refresh"]})

        reused = self.client.post(reverse("token_refresh"), {"refresh": self.tokens["refresh"]})

        self.assertEqual(reused.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_makes_the_refresh_token_stop_working(self):
        response = self.client.post(reverse("token_logout"), {"refresh": self.tokens["refresh"]})
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        after = self.client.post(reverse("token_refresh"), {"refresh": self.tokens["refresh"]})

        self.assertEqual(after.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_with_an_invalid_token_returns_401(self):
        response = self.client.post(reverse("token_logout"), {"refresh": "not-a-token"})

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_without_a_token_returns_400(self):
        response = self.client.post(reverse("token_logout"), {})

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
