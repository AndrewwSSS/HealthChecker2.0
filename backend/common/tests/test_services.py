from django.test import TestCase
from account.models import Account
from common.services import model_update


class CommonServiceTests(TestCase):
    def setUp(self):
        self.user = Account.objects.create_user(
            username="testuser",
            email="test@example.com"
        )

    def test_model_update_success(self):
        fields = ["username", "email"]
        data = {"username": "newuser", "email": "new@example.com"}
        user, has_updated = model_update(
            instance=self.user,
            fields=fields,
            data=data
        )
        self.assertTrue(has_updated)
        self.assertEqual(user.username, "newuser")
        self.assertEqual(user.email, "new@example.com")

    def test_model_update_no_change(self):
        fields = ["username"]
        data = {"username": "testuser"}
        user, has_updated = model_update(
            instance=self.user,
            fields=fields,
            data=data
        )
        self.assertFalse(has_updated)
        self.assertEqual(user.username, "testuser")

    def test_model_update_partial_fields(self):
        fields = ["username", "email"]
        data = {"username": "newuser"} # email not in data
        user, has_updated = model_update(
            instance=self.user,
            fields=fields,
            data=data
        )
        self.assertTrue(has_updated)
        self.assertEqual(user.username, "newuser")
        self.assertEqual(user.email, "test@example.com")
