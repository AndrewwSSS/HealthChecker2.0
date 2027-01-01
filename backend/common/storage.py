from django.conf import settings
from storages.backends.s3 import S3Storage


class PrivateS3Storage(S3Storage):
    """Private S3 storage: links to files are signed and expire (AWS_QUERYSTRING_EXPIRE).

    Django and the browser can reach the storage at different addresses. The signature covers
    the host name, so links are signed for the browser's one, AWS_S3_PUBLIC_ENDPOINT_URL.
    """

    def __init__(self, **options):
        super().__init__(**options)
        self._public = S3Storage(**{**options, "endpoint_url": settings.AWS_S3_PUBLIC_ENDPOINT_URL})

    def url(self, name, parameters=None, expire=None, http_method=None):
        return self._public.url(name, parameters=parameters, expire=expire, http_method=http_method)
