from django.test import TestCase

from account.models import Account
from DailyMetrics.models import MeasurementType
from DailyMetrics.selectors import measurement_type_list


class MeasurementTypeOrderingTests(TestCase):
    def test_types_keep_creation_order_after_an_update(self):
        user = Account.objects.create_user(username="u", email="u@example.com", password="pass")
        weight = MeasurementType.objects.create(name="weight", unit="kg", category=MeasurementType.BODY)
        steps = MeasurementType.objects.create(name="steps", unit="steps", category=MeasurementType.ACTIVITY)

        weight.save()

        self.assertEqual(list(measurement_type_list(user=user)), [weight, steps])
