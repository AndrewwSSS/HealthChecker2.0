from typing import List, Optional

from django.db import transaction

from account.models import Account
from common.services import model_update



@transaction.atomic
def user_create(
    *,  username: str,
    email: str,
    password: Optional[str] = None
) -> Account:
    return Account.objects.create_user(
        email=email,
        username=username,
        password=password
    )

@transaction.atomic
def user_update(*, user: Account, data) -> Account:
    
    non_side_effect_fields: List[str] = [
        # "first_name",
        # "last_name",
        "username",
    ]

    user, has_updated = model_update(
        instance=user,
        fields=non_side_effect_fields,
        data=data
    )

    return user