from typing import List, Optional

from django.db import transaction
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from account.models import Account
from common.services import model_update


@transaction.atomic
def user_create(
    *, username: str, email: str, password: Optional[str] = None
) -> Account:
    return Account.objects.create_user(
        email=email, username=username, password=password
    )


@transaction.atomic
def user_update(*, user: Account, data) -> Account:

    non_side_effect_fields: List[str] = [
        # "first_name",
        # "last_name",
        "username",
        "email",
        "bio",
    ]

    user, has_updated = model_update(
        instance=user, fields=non_side_effect_fields, data=data
    )

    return user


def user_sessions_end(*, user: Account) -> None:
    """Ends all of the user's sessions: every refresh token stops working.

    Devices are logged out when their access token runs out (15 minutes at most).
    """
    active = OutstandingToken.objects.filter(user=user, blacklistedtoken__isnull=True)
    BlacklistedToken.objects.bulk_create(
        [BlacklistedToken(token=token) for token in active], ignore_conflicts=True
    )


@transaction.atomic
def user_update_password(*, user: Account, current_password: str, new_password) -> bool:
    """Changes the password and ends all sessions (someone else may know the old one)."""
    if not user.check_password(current_password):
        return False

    user.set_password(new_password)
    user.save()
    user_sessions_end(user=user)
    return True

