from collections.abc import Sequence
from typing import Type
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.authentication import BaseAuthentication


class ApiAuthMixin:
    # authentication_classes: Sequence[Type[BaseAuthentication]] = [
    #     JSONWebTokenAuthentication,
    # ]
    permission_classes: BasePermission = (IsAuthenticated,)
