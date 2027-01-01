import os
from pathlib import Path
from dotenv import load_dotenv
from datetime import timedelta

from common.env import env_bool, env_list
from common.weak_secrets import DEFAULT_STORAGE_KEY, refuse_weak_secrets

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.getenv("DJANGO_SECRET_KEY")

# Off unless DJANGO_DEBUG is set to true: debug pages show code, settings and paths.
DEBUG = env_bool("DJANGO_DEBUG", default=False)

# Host names Django answers to. Needed when DEBUG is off; comma-separated.
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1")

# Comma-separated list of frontend origins allowed to call the API.
# Default: the Vite dev server in Docker (port 3000) and locally (port 5173).
CORS_ALLOWED_ORIGINS = env_list(
    "CORS_ALLOWED_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,"
    "http://localhost:5173,http://127.0.0.1:5173",
)
# Lets those origins send the refresh token cookie.
CORS_ALLOW_CREDENTIALS = True

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    # Turns a broken unique rule (two identical requests at once) into a 400.
    "EXCEPTION_HANDLER": "common.exception_handler.exception_handler",
}

# Short access tokens: the frontend gets a new one with the refresh token on a 401.
# Each refresh also returns a new refresh token (rotation), so active users stay logged in.
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=1),
    "ROTATE_REFRESH_TOKENS": True,
    # A refresh token works once: after a refresh, or a logout, it is rejected.
    # A stolen copy stops working as soon as the real user refreshes.
    "BLACKLIST_AFTER_ROTATION": True,
}

# The refresh token lives in an HTTP-only cookie (see account/views.py), so page
# scripts can't read it. Only the token endpoints receive it (the cookie path).
# SameSite=Strict: the frontend and the API must be on the same site, e.g.
# app.example.com + api.example.com, or localhost:3000 + localhost:8000.
REFRESH_COOKIE_NAME = "refresh_token"
REFRESH_COOKIE_PATH = "/api/v1/token/"
# Secure (HTTPS only) unless turned off. Chrome and Firefox accept it on
# http://localhost; Safari may need AUTH_COOKIE_SECURE=false locally.
REFRESH_COOKIE_SECURE = env_bool("AUTH_COOKIE_SECURE", default=True)

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "storages",
    "common",
    "account",
    "dish",
    "meal",
    "DailyMetrics",
    "GoalRecords",
    "training",
]

AUTH_USER_MODEL = "account.Account"

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "app.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "app.wsgi.application"

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.getenv("POSTGRES_DB"),
        "USER": os.getenv("POSTGRES_USER"),
        "PASSWORD": os.getenv("POSTGRES_PASSWORD"),
        "HOST": os.getenv("POSTGRES_HOST"),
        "PORT": os.getenv("POSTGRES_PORT"),
    }
}


AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]

LANGUAGE_CODE = "en-us"

TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"

STORAGES = {
    "default": {
        "BACKEND": "common.storage.PrivateS3Storage",
    },
    "staticfiles": {
        "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage",
    },
}

AWS_ACCESS_KEY_ID = os.getenv("MINIO_ACCESS_KEY", DEFAULT_STORAGE_KEY)
AWS_SECRET_ACCESS_KEY = os.getenv("MINIO_SECRET_KEY", DEFAULT_STORAGE_KEY)
if not DEBUG:
    refuse_weak_secrets(SECRET_KEY, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)
AWS_STORAGE_BUCKET_NAME = os.getenv("MINIO_BUCKET_NAME", "healthchecker")
AWS_S3_ENDPOINT_URL = os.getenv("MINIO_ENDPOINT_URL", "http://minio:9000")
# The address of the storage for the browser; links to photos are signed for it.
AWS_S3_PUBLIC_ENDPOINT_URL = os.getenv("MINIO_PUBLIC_ENDPOINT_URL", "http://localhost:9000")
AWS_S3_FILE_OVERWRITE = False
# Seconds until a link to a photo stops working.
AWS_QUERYSTRING_EXPIRE = 3600
AWS_S3_SIGNATURE_VERSION = "s3v4"
# MinIO has the bucket in the path (host/bucket/file), not in the host name.
AWS_S3_ADDRESSING_STYLE = "path"
AWS_S3_VERIFY = not env_bool("MINIO_SKIP_TLS_VERIFY", default=False)

# AI provider settings
AI_PROVIDER = os.getenv("AI_PROVIDER", "openai")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o")
# Per-user limit for all AI endpoints together (DRF rate format, e.g. "20/hour").
# Counted in the default cache, so with several server processes use a shared cache (Redis).
AI_RATE_LIMIT = os.getenv("AI_RATE_LIMIT", "20/hour")

# Sign-up attempts per IP address (see common/throttles.py). Sign-up errors say
# whether a username or email is taken, so this keeps checking many of them slow.
SIGNUP_RATE_LIMIT = os.getenv("SIGNUP_RATE_LIMIT", "10/hour")

# Tests always use the stub AI provider (see common/test_runner.py).
TEST_RUNNER = "common.test_runner.TestRunner"

