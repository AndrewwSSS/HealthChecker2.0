from unittest import mock

from django.conf import settings
from django.db import IntegrityError
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient, APITestCase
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


class PasswordChangeSessionTests(APITestCase):
    """Changing the password ends every session except the one that changed it."""

    url = reverse("user-update-password")

    def setUp(self):
        Account.objects.create_user(username="me", email="me@example.com", password="Old-pass-123")
        self.other = APIClient()  # another device, logged in too
        self._login(self.other)
        access = self._login(self.client)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        self.this_cookie = self.client.cookies[settings.REFRESH_COOKIE_NAME].value

    def _login(self, client):
        response = client.post(reverse("token_obtain_pair"), {"username": "me", "password": "Old-pass-123"})
        return response.data["access"]

    def _change(self, current="Old-pass-123"):
        return self.client.post(self.url, {"current_password": current, "new_password": "New-pass-456"})

    def _refresh(self, client, cookie=None):
        if cookie is not None:
            client.cookies[settings.REFRESH_COOKIE_NAME] = cookie
        return client.post(reverse("token_refresh"))

    def test_other_devices_are_logged_out(self):
        self.assertEqual(self._change().status_code, status.HTTP_200_OK)

        self.assertEqual(self._refresh(self.other).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_this_device_gets_a_new_session(self):
        response = self._change()

        self.assertIn("access", response.data)
        self.assertNotIn("refresh", response.data)
        new_cookie = response.cookies[settings.REFRESH_COOKIE_NAME]
        self.assertTrue(new_cookie["httponly"])
        self.assertNotEqual(new_cookie.value, self.this_cookie)
        self.assertEqual(self._refresh(self.client).status_code, status.HTTP_200_OK)

    def test_old_cookie_of_this_device_stops_working(self):
        self._change()

        self.assertEqual(self._refresh(APIClient(), self.this_cookie).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_wrong_current_password_ends_nothing(self):
        self.assertEqual(self._change(current="wrong").status_code, status.HTTP_400_BAD_REQUEST)

        self.assertEqual(self._refresh(self.other).status_code, status.HTTP_200_OK)


class TokenTests(APITestCase):
    """Login session: short access tokens in the body, the refresh token in an
    HTTP-only cookie that rotates on each refresh and works only once."""

    def setUp(self):
        Account.objects.create_user(username="u", email="u@t.com", password="Pass-12345")
        self.login = self.client.post(
            reverse("token_obtain_pair"), {"username": "u", "password": "Pass-12345"}
        )

    def cookie(self, response=None):
        return (response or self.login).cookies.get(settings.REFRESH_COOKIE_NAME)

    def refresh(self, token=None):
        if token is not None:
            self.client.cookies[settings.REFRESH_COOKIE_NAME] = token
        return self.client.post(reverse("token_refresh"))

    def test_access_token_lasts_15_minutes(self):
        token = AccessToken(self.login.data["access"])

        # "iat" comes from the refresh token, "exp" is set a moment later, so a
        # second can tick over between them.
        self.assertAlmostEqual(token["exp"] - token["iat"], 15 * 60, delta=1)

    def test_login_puts_refresh_token_only_in_a_safe_cookie(self):
        self.assertNotIn("refresh", self.login.data)
        cookie = self.cookie()
        self.assertTrue(cookie.value)
        self.assertTrue(cookie["httponly"])
        self.assertEqual(cookie["samesite"], "Strict")
        self.assertEqual(cookie["path"], "/api/v1/token/")
        self.assertTrue(cookie["secure"])
        self.assertEqual(cookie["max-age"], 24 * 60 * 60)

    @override_settings(REFRESH_COOKIE_SECURE=False)
    def test_secure_flag_can_be_turned_off_for_local_http(self):
        login = self.client.post(reverse("token_obtain_pair"), {"username": "u", "password": "Pass-12345"})

        self.assertFalse(self.cookie(login)["secure"])

    def test_wrong_password_sets_no_cookie(self):
        self.client.cookies.clear()
        response = self.client.post(reverse("token_obtain_pair"), {"username": "u", "password": "wrong"})

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertIsNone(self.cookie(response))

    def test_refresh_with_cookie_returns_access_and_rotates_cookie(self):
        response = self.refresh()

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertNotIn("refresh", response.data)
        self.assertNotEqual(self.cookie(response).value, self.cookie().value)
        self.assertEqual(self.refresh().status_code, status.HTTP_200_OK)

    def test_old_refresh_token_is_rejected_after_a_refresh(self):
        old = self.cookie().value
        self.refresh()

        reused = self.refresh(old)

        self.assertEqual(reused.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.cookie(reused).value, "")  # cookie deleted

    def test_refresh_without_cookie_returns_401(self):
        self.client.cookies.clear()

        self.assertEqual(self.refresh().status_code, status.HTTP_401_UNAUTHORIZED)

    def test_refresh_ignores_a_token_in_the_body(self):
        token = self.cookie().value
        self.client.cookies.clear()

        response = self.client.post(reverse("token_refresh"), {"refresh": token})

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_refresh_with_a_garbage_cookie_returns_401(self):
        self.assertEqual(self.refresh("not-a-token").status_code, status.HTTP_401_UNAUTHORIZED)

    def test_refresh_for_a_deactivated_user_returns_401(self):
        Account.objects.filter(username="u").update(is_active=False)

        self.assertEqual(self.refresh().status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_ends_the_session_and_deletes_the_cookie(self):
        token = self.cookie().value

        response = self.client.post(reverse("token_logout"))

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(self.cookie(response).value, "")
        self.assertEqual(self.refresh(token).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_without_or_with_a_bad_cookie_still_succeeds(self):
        self.client.cookies.clear()
        self.assertEqual(self.client.post(reverse("token_logout")).status_code, status.HTTP_204_NO_CONTENT)

        self.client.cookies[settings.REFRESH_COOKIE_NAME] = "not-a-token"
        self.assertEqual(self.client.post(reverse("token_logout")).status_code, status.HTTP_204_NO_CONTENT)
