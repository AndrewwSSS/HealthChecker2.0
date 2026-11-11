from django.test import TestCase
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken
from rest_framework_simplejwt.tokens import RefreshToken

from account.models import Account
from account.services import user_create, user_sessions_end, user_update


class AccountServiceTests(TestCase):
    def test_user_create(self):
        user = user_create(
            username="testuser",
            email="test@example.com",
            password="password123"
        )
        self.assertEqual(Account.objects.count(), 1)
        self.assertEqual(user.username, "testuser")
        self.assertEqual(user.email, "test@example.com")

    def test_user_update(self):
        user = Account.objects.create_user(
            username="olduser",
            email="old@example.com"
        )
        updated_user = user_update(
            user=user,
            data={"username": "newuser"}
        )
        self.assertEqual(updated_user.username, "newuser")
        user.refresh_from_db()
        self.assertEqual(user.username, "newuser")

    def test_user_update_saves_email_and_bio(self):
        user = Account.objects.create_user(username="someone", email="old@example.com")
        user_update(user=user, data={"email": "new@example.com", "bio": "Runs every morning."})
        user.refresh_from_db()
        self.assertEqual(user.email, "new@example.com")
        self.assertEqual(user.bio, "Runs every morning.")


class UserSessionsEndTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(username="me", email="me@example.com", password="Pass-12345")
        self.other = Account.objects.create_user(username="other", email="o@example.com", password="Pass-12345")

    def test_blacklists_all_of_the_users_tokens_only(self):
        mine = [RefreshToken.for_user(self.user) for _ in range(3)]
        theirs = RefreshToken.for_user(self.other)

        user_sessions_end(user=self.user)

        blacklisted = set(BlacklistedToken.objects.values_list("token__jti", flat=True))
        self.assertEqual(blacklisted, {t["jti"] for t in mine})
        self.assertNotIn(theirs["jti"], blacklisted)

    def test_running_twice_is_safe(self):
        token = RefreshToken.for_user(self.user)
        token.blacklist()

        user_sessions_end(user=self.user)
        user_sessions_end(user=self.user)

        self.assertEqual(BlacklistedToken.objects.count(), 1)
