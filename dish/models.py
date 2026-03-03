from django.db import models

from account.models import Account


class Dish(models.Model):
    name: str = models.CharField(max_length=255, unique=True)
    description: str = models.TextField(blank=True)

    created_by: Account = models.ForeignKey(
        "account.Account", on_delete=models.SET_NULL, null=True
    )

    calories: int = models.IntegerField()
    carbohydrates: int = models.IntegerField()
    proteins: int = models.IntegerField()
    fats: int = models.IntegerField()

    def __str__(self):
        return f"{self.name} ({self.calories}/{self.proteins}/{self.fats}/{self.carbohydrates})"
