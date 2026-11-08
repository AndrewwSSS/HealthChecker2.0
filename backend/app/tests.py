from django.test import SimpleTestCase, override_settings


@override_settings(CORS_ALLOWED_ORIGINS=["http://localhost:3000"])
class CorsTests(SimpleTestCase):
    url = "/api/v1/token/"

    def preflight(self, origin):
        return self.client.options(
            self.url,
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "authorization,content-type",
            },
        )

    def test_allowed_origin_gets_cors_headers(self):
        response = self.preflight("http://localhost:3000")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.headers["Access-Control-Allow-Origin"], "http://localhost:3000"
        )
        self.assertIn(
            "authorization", response.headers["Access-Control-Allow-Headers"]
        )

    def test_unknown_origin_gets_no_cors_headers(self):
        response = self.preflight("http://evil.example")

        self.assertNotIn("Access-Control-Allow-Origin", response.headers)
