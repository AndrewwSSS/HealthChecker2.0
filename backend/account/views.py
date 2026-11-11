from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError
from rest_framework import serializers, status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.pagination import LimitOffsetPagination
from rest_framework.response import Response
from rest_framework.validators import UniqueValidator
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView


from account.filters import BaseAccountFilter
from account.models import Account
from account.selectors import user_get, user_list
from account.services import user_create, user_update, user_update_password
from common.pagination import get_paginated_response
from common.mixins import ApiAdminMixin, ApiAuthMixin
from common.throttles import SignUpThrottleMixin


def check_password_rules(password: str, user: Account) -> None:
    """Runs AUTH_PASSWORD_VALIDATORS; `user` lets them reject passwords like the username."""
    try:
        validate_password(password, user=user)
    except DjangoValidationError as exc:
        raise serializers.ValidationError(list(exc.messages))


class UserDetailApi(ApiAdminMixin, APIView):
    class OutputSerializer(serializers.Serializer):
        id = serializers.IntegerField()
        email = serializers.CharField()
        username = serializers.CharField()

    def get(self, request, user_id: int) -> Response:
        user = user_get(user_id)

        data = self.OutputSerializer(user).data

        return Response(data)


class UserListApi(ApiAdminMixin, APIView):
    class Pagination(LimitOffsetPagination):
        default_limit = 1

    class FilterSerializer(serializers.Serializer):
        id = serializers.IntegerField(required=False)
        is_admin = serializers.BooleanField(
            required=False, allow_null=True, default=None
        )
        email = serializers.EmailField(required=False)

    class OutputSerializer(serializers.ModelSerializer):
        class Meta:
            model = Account
            fields = ("id", "username", "email")

    def get(self, request):
        # Make sure the filters are valid, if passed
        filters_serializer = self.FilterSerializer(data=request.query_params)
        filters_serializer.is_valid(raise_exception=True)

        users = user_list(filters=filters_serializer.validated_data)

        return get_paginated_response(
            pagination_class=self.Pagination,
            serializer_class=self.OutputSerializer,
            queryset=users,
            request=request,
            view=self,
        )


class UserCreateApi(SignUpThrottleMixin, APIView):
    class InputSerializer(serializers.Serializer):
        username = serializers.CharField(
            max_length=20,
            validators=[
                UniqueValidator(
                    queryset=Account.objects.all(),
                    message="This username is already taken.",
                )
            ],
        )
        password = serializers.CharField(max_length=128, trim_whitespace=False)
        email = serializers.EmailField(
            validators=[
                UniqueValidator(
                    queryset=Account.objects.all(),
                    lookup="iexact",
                    message="An account with this email already exists.",
                )
            ],
        )

        def validate(self, attrs):
            # An unsaved user, so the rules can compare the password with the name and email.
            user = Account(username=attrs["username"], email=attrs["email"])
            try:
                check_password_rules(attrs["password"], user)
            except serializers.ValidationError as exc:
                raise serializers.ValidationError({"password": exc.detail})
            return attrs

    def post(self, request):
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            user = user_create(**serializer.validated_data)
        except IntegrityError:
            # Two sign-ups with the same name at the same moment can both pass
            # the checks above; the database then rejects the second one.
            raise serializers.ValidationError(
                {"non_field_errors": ["This username or email is already taken."]}
            )

        data = UserDetailApi.OutputSerializer(user).data

        return Response(data)


class UserUpdateApi(ApiAdminMixin, APIView):
    class InputSerializer(serializers.Serializer):
        username = serializers.CharField(required=True)

    def post(self, request, user_id):
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = user_get(user_id)
        user = user_update(user=user, data=serializer.validated_data)

        data = UserDetailApi.OutputSerializer(user).data

        return Response(data)


class UserMeApi(ApiAuthMixin, APIView):
    class OutputSerializer(serializers.Serializer):
        # Only the owner sees the bio, so it is not in the admin serializers.
        id = serializers.IntegerField()
        email = serializers.CharField()
        username = serializers.CharField()
        bio = serializers.CharField()

    def get(self, request) -> Response:
        data = self.OutputSerializer(request.user).data
        return Response(data)


class UserUpdateMeApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        # UniqueValidator skips serializer.instance, so the user's own
        # current username and email still pass.
        username = serializers.CharField(
            required=False,
            max_length=20,
            validators=[
                UniqueValidator(
                    queryset=Account.objects.all(),
                    message="This username is already taken.",
                )
            ],
        )
        email = serializers.EmailField(
            required=False,
            validators=[
                UniqueValidator(
                    queryset=Account.objects.all(),
                    lookup="iexact",
                    message="An account with this email already exists.",
                )
            ],
        )
        bio = serializers.CharField(required=False, allow_blank=True, max_length=500)

    def post(self, request):
        serializer = self.InputSerializer(instance=request.user, data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            user = user_update(user=request.user, data=serializer.validated_data)
        except IntegrityError:
            # Another user took the name or email between the check and the save.
            raise serializers.ValidationError(
                {"non_field_errors": ["This username or email is already taken."]}
            )

        data = UserMeApi.OutputSerializer(user).data
        return Response(data)


class UserUpdatePasswordApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        current_password = serializers.CharField(required=True, trim_whitespace=False)
        new_password = serializers.CharField(required=True, max_length=128, trim_whitespace=False)

        def validate_new_password(self, value):
            check_password_rules(value, self.context["request"].user)
            return value

    def post(self, request):
        serializer = self.InputSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)

        success = user_update_password(
            user=request.user,
            **serializer.validated_data,
        )

        if not success:
            return Response(
                {"detail": "Incorrect password"},
                status=status.HTTP_400_BAD_REQUEST
            )

        # All sessions were ended; this one continues with new tokens.
        refresh = RefreshToken.for_user(request.user)
        response = Response({
            "detail": "Password updated successfully",
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        })
        _set_refresh_cookie(response)
        return response


# --- Login session: access token in the body, refresh token in an HTTP-only cookie ---


def _set_refresh_cookie(response: Response) -> None:
    """Moves the refresh token from the response body into the cookie."""
    refresh = response.data.pop("refresh")
    response.set_cookie(
        settings.REFRESH_COOKIE_NAME,
        refresh,
        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
        path=settings.REFRESH_COOKIE_PATH,
        secure=settings.REFRESH_COOKIE_SECURE,
        httponly=True,
        samesite="Strict",
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        settings.REFRESH_COOKIE_NAME, path=settings.REFRESH_COOKIE_PATH, samesite="Strict"
    )


def _session_ended() -> Response:
    response = Response(
        {"detail": "Your session has ended. Please log in again."},
        status=status.HTTP_401_UNAUTHORIZED,
    )
    _clear_refresh_cookie(response)
    return response


class TokenLoginApi(TokenObtainPairView):
    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == status.HTTP_200_OK:
            _set_refresh_cookie(response)
        return response


class TokenRefreshApi(TokenRefreshView):
    """Reads the refresh token from the cookie, sets the new (rotated) one."""

    def post(self, request, *args, **kwargs):
        refresh = request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
        if not refresh:
            return _session_ended()

        serializer = self.get_serializer(data={"refresh": refresh})
        try:
            serializer.is_valid(raise_exception=True)
        except (TokenError, AuthenticationFailed):
            # Expired, already used (blacklisted), or the user was deactivated.
            return _session_ended()

        response = Response(serializer.validated_data, status=status.HTTP_200_OK)
        _set_refresh_cookie(response)
        return response


class TokenLogoutApi(APIView):
    """Blacklists the refresh token from the cookie and deletes the cookie."""

    authentication_classes = ()
    permission_classes = ()

    def post(self, request):
        refresh = request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
        if refresh:
            try:
                RefreshToken(refresh).blacklist()
            except TokenError:
                pass  # already expired or used: nothing left to end
        response = Response(status=status.HTTP_204_NO_CONTENT)
        _clear_refresh_cookie(response)
        return response
