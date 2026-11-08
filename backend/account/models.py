from django.db import models
from django.contrib.auth.models import AbstractUser


class Account(AbstractUser):
    # remove default fields
    first_name = None
    last_name = None

    email: str = models.EmailField("Email Address", unique=True)
    username: str = models.CharField(max_length=60, unique=True)
    bio: str = models.TextField(blank=True)

    EMAIL_FIELD = "email"
    USERNAME_FIELD = "username"
    REQUIRED_FIELDS: list[str] = []
