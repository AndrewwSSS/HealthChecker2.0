import os
import runpy
from pathlib import Path
from unittest import mock

from django.test import SimpleTestCase

SETTINGS_FILE = Path(__file__).with_name("settings.py")


def load_settings(**env):
    """The settings as they are with only these environment variables set."""
    with mock.patch.dict(os.environ, env, clear=True), mock.patch("dotenv.load_dotenv"):
        return runpy.run_path(str(SETTINGS_FILE))


class StorageTlsSettingTests(SimpleTestCase):
    def test_certificate_is_checked_by_default(self):
        self.assertIs(load_settings()["AWS_S3_VERIFY"], True)

    def test_check_can_be_turned_off(self):
        self.assertIs(load_settings(MINIO_SKIP_TLS_VERIFY="true")["AWS_S3_VERIFY"], False)

    def test_certificate_is_checked_for_any_other_value(self):
        for value in ["false", "", "ture"]:
            with self.subTest(value=value):
                self.assertIs(load_settings(MINIO_SKIP_TLS_VERIFY=value)["AWS_S3_VERIFY"], True)
