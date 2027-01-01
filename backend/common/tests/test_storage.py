from urllib.parse import parse_qs, urlsplit

from django.test import SimpleTestCase, override_settings

from common.storage import PrivateS3Storage


@override_settings(
    AWS_ACCESS_KEY_ID="test-key",
    AWS_SECRET_ACCESS_KEY="test-secret",
    AWS_STORAGE_BUCKET_NAME="photos",
    AWS_S3_ENDPOINT_URL="http://internal:9000",
    AWS_S3_PUBLIC_ENDPOINT_URL="https://files.example.com",
)
class PrivateS3StorageTests(SimpleTestCase):
    def test_link_uses_the_public_address(self):
        url = urlsplit(PrivateS3Storage().url("trainings/IMG 1.jpg"))

        self.assertEqual(f"{url.scheme}://{url.netloc}", "https://files.example.com")
        self.assertEqual(url.path, "/photos/trainings/IMG%201.jpg")

    def test_link_is_signed_and_expires_after_an_hour(self):
        query = parse_qs(urlsplit(PrivateS3Storage().url("trainings/IMG_1.jpg")).query)

        self.assertTrue(query["X-Amz-Signature"][0])
        self.assertEqual(query["X-Amz-Expires"], ["3600"])

    def test_link_does_not_contain_the_secret_key(self):
        self.assertNotIn("test-secret", PrivateS3Storage().url("trainings/IMG_1.jpg"))

    def test_files_are_still_saved_through_the_internal_address(self):
        storage = PrivateS3Storage()
        storage.url("trainings/IMG_1.jpg")

        self.assertEqual(storage.connection.meta.client.meta.endpoint_url, "http://internal:9000")

    def test_both_connections_follow_the_tls_setting(self):
        for verify in [True, False]:
            with self.subTest(verify=verify), override_settings(AWS_S3_VERIFY=verify):
                storage = PrivateS3Storage()

                self.assertIs(storage.verify, verify)
                self.assertIs(storage._public.verify, verify)
