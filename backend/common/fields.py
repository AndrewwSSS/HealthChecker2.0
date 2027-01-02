from django.core.validators import validate_image_file_extension
from PIL import Image
from rest_framework import serializers

from common.validators import validate_photo_size

# Same types as the frontend (PHOTO_TYPES in the pages that upload photos).
PHOTO_FORMATS = ("JPEG", "PNG", "WEBP")


class PhotoField(serializers.ImageField):
    """
    An uploaded JPEG, PNG or WebP photo of limited size.

    DRF's ImageField lets Pillow try every format it knows, and runs validators only after the file was opened.
    Here the size is checked first, and no other decoder ever reads the file.
    """

    default_error_messages = {"photo_type": "Upload a valid JPEG, PNG or WebP photo."}

    def to_internal_value(self, data):
        photo = serializers.FileField.to_internal_value(self, data)
        validate_photo_size(photo)
        validate_image_file_extension(photo)
        try:
            image = Image.open(photo, formats=PHOTO_FORMATS)
            image.verify()
        except Exception:  # Pillow raises many different errors for a broken file
            self.fail("photo_type")
        photo.content_type = Image.MIME.get(image.format)
        photo.seek(0)
        return photo
