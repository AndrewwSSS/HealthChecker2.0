from django.test import TestCase
from account.models import Account
from account.selectors import user_list, user_get


class AccountSelectorTests(TestCase):
    def setUp(self):
        self.user1 = Account.objects.create_user(
            username="user1",
            
            email="user1@example.com"
        )
        self.user2 = Account.objects.create_user(
            username="user2",
            email="user2@example.com"
        )

    def test_user_list(self):
        users = user_list()
        self.assertEqual(users.count(), 2)
        self.assertIn(self.user1, users)
        self.assertIn(self.user2, users)

    def test_user_get(self):
        user = user_get(self.user1.id)
        self.assertEqual(user, self.user1)

    def test_user_list_filtering(self):
        # Assuming BaseAccountFilter works as expected
        users = user_list(filters={"username": "user1"})
        self.assertEqual(users.count(), 1)
        self.assertEqual(users.first(), self.user1)

    def test_user_list_keeps_creation_order_after_an_update(self):
        self.user1.save()

        self.assertEqual(list(user_list()), [self.user1, self.user2])
