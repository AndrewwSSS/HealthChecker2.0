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
