from rest_framework import serializers

# Same limit as the frontend (MAX_PHOTO_BYTES in the pages that upload photos).
MAX_PHOTO_BYTES = 10 * 1024 * 1024


def validate_photo_size(photo) -> None:
    """Serializer validator for every uploaded photo."""
    if photo is not None and photo.size > MAX_PHOTO_BYTES:
        raise serializers.ValidationError("The photo must be 10 MB or smaller.")
