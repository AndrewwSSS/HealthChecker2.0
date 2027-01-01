import os
import runpy
from pathlib import Path
from unittest import mock

from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase

SETTINGS_FILE = Path(__file__).with_name("settings.py")

GOOD_SECRETS = {
    "DJANGO_SECRET_KEY": "k" * 50,
    "MINIO_ACCESS_KEY": "photos-app",
    "MINIO_SECRET_KEY": "test-storage-secret",
}


def load_settings(**env):
    """The settings as they are with only these environment variables set."""
    with mock.patch.dict(os.environ, env, clear=True), mock.patch("dotenv.load_dotenv"):
        return runpy.run_path(str(SETTINGS_FILE))


class StorageTlsSettingTests(SimpleTestCase):
    def test_certificate_is_checked_by_default(self):
        self.assertIs(load_settings(**GOOD_SECRETS)["AWS_S3_VERIFY"], True)

    def test_check_can_be_turned_off(self):
        settings = load_settings(**GOOD_SECRETS, MINIO_SKIP_TLS_VERIFY="true")

        self.assertIs(settings["AWS_S3_VERIFY"], False)

    def test_certificate_is_checked_for_any_other_value(self):
        for value in ["false", "", "ture"]:
            with self.subTest(value=value):
                settings = load_settings(**GOOD_SECRETS, MINIO_SKIP_TLS_VERIFY=value)

                self.assertIs(settings["AWS_S3_VERIFY"], True)


class WeakSecretsTests(SimpleTestCase):
    def assert_refused(self, env, *names):
        with self.assertRaises(ImproperlyConfigured) as caught:
            load_settings(**env)
        message = str(caught.exception)
        for name in GOOD_SECRETS:
            self.assertEqual(name in message, name in names, message)
        return message

    def test_good_secrets_start(self):
        self.assertIs(load_settings(**GOOD_SECRETS)["DEBUG"], False)

    def test_each_weak_secret_is_refused(self):
        weak_values = {
            "DJANGO_SECRET_KEY": ["", "k" * 49, " " * 50],
            "MINIO_ACCESS_KEY": ["", " ", "minioadmin"],
            "MINIO_SECRET_KEY": ["", " ", "minioadmin"],
        }
        for name, values in weak_values.items():
            for value in values:
                with self.subTest(name=name, value=value):
                    self.assert_refused({**GOOD_SECRETS, name: value}, name)

    def test_each_missing_secret_is_refused(self):
        for name in GOOD_SECRETS:
            with self.subTest(name=name):
                env = {key: value for key, value in GOOD_SECRETS.items() if key != name}
                self.assert_refused(env, name)

    def test_error_names_every_weak_secret_without_its_value(self):
        message = self.assert_refused(
            {"DJANGO_SECRET_KEY": "abc123", "MINIO_ACCESS_KEY": "minioadmin"}, *GOOD_SECRETS
        )

        self.assertNotIn("abc123", message)
        self.assertNotIn("minioadmin", message)

    def test_local_development_allows_weak_secrets(self):
        settings = load_settings(DJANGO_DEBUG="true", DJANGO_SECRET_KEY="short")

        self.assertEqual(settings["AWS_ACCESS_KEY_ID"], "minioadmin")
