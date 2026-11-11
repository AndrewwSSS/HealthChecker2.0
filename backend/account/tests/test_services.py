from django.test import TestCase
from account.models import Account
from account.services import user_create, user_update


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
