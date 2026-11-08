from django.test import TestCase
from account.models import Account


class AccountModelTests(TestCase):
    def test_account_creation(self):
        user = Account.objects.create_user(
            username="testuser",
            email="test@example.com",
            password="password123"
        )
        self.assertEqual(user.username, "testuser")
        self.assertEqual(user.email, "test@example.com")
        self.assertTrue(user.is_active)

    def test_account_str_representation(self):
        user = Account.objects.create_user(
            username="testuser",
            email="test@example.com",
            password="password123"
        )
        self.assertEqual(str(user), "testuser")
