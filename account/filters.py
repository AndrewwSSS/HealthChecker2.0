import django_filters

from account.models import Account


class BaseAccountFilter(django_filters.FilterSet):
    class Meta:
        model = Account
        fields = ("id", "username", "email")
