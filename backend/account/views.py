from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError
from rest_framework import serializers, status
from rest_framework.pagination import LimitOffsetPagination
from rest_framework.response import Response
from rest_framework.validators import UniqueValidator
from rest_framework.views import APIView


from account.filters import BaseAccountFilter
from account.models import Account
from account.selectors import user_get, user_list
from account.services import user_create, user_update, user_update_password
from common.pagination import get_paginated_response
from common.mixins import ApiAdminMixin, ApiAuthMixin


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


class UserCreateApi(APIView):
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

        return Response({"detail": "Password updated successfully"})
