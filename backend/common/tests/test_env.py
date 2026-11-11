import os
from unittest import mock

from django.test import SimpleTestCase

from common.env import env_bool, env_list


class EnvBoolTests(SimpleTestCase):
    def test_true_values(self):
        for value in ["1", "true", "True", "YES", " on "]:
            with mock.patch.dict(os.environ, {"FLAG": value}):
                self.assertTrue(env_bool("FLAG"), value)

    def test_other_values_are_false(self):
        for value in ["0", "false", "no", "off", "Ture", "enabled"]:
            with mock.patch.dict(os.environ, {"FLAG": value}):
                self.assertFalse(env_bool("FLAG", default=True), value)

    def test_missing_or_empty_uses_default(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            self.assertFalse(env_bool("FLAG"))
            self.assertTrue(env_bool("FLAG", default=True))
        with mock.patch.dict(os.environ, {"FLAG": "  "}):
            self.assertFalse(env_bool("FLAG"))


class EnvListTests(SimpleTestCase):
    def test_splits_and_trims(self):
        with mock.patch.dict(os.environ, {"HOSTS": " localhost, 127.0.0.1 ,,example.com "}):
            self.assertEqual(env_list("HOSTS"), ["localhost", "127.0.0.1", "example.com"])

    def test_missing_uses_default(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            self.assertEqual(env_list("HOSTS", "a,b"), ["a", "b"])
            self.assertEqual(env_list("HOSTS"), [])
