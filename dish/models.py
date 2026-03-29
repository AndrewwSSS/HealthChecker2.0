from django.db import models
from django.db.models import Q

from account.models import Account


class Product(models.Model):
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)

    owner = models.ForeignKey(
        "account.Account", on_delete=models.SET_NULL, null=True, blank=True
    )
    is_public = models.BooleanField(default=False)

    calories = models.IntegerField()
    carbohydrates = models.IntegerField()
    proteins = models.IntegerField()
    fats = models.IntegerField()

    photo = models.ImageField(upload_to="products/", null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["name", "owner"],
                condition=Q(owner__isnull=False),
                name="unique_product_name_per_owner",
            ),
            models.UniqueConstraint(
                fields=["name"],
                condition=Q(owner__isnull=True),
                name="unique_product_name_system",
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.calories}/{self.proteins}/{self.fats}/{self.carbohydrates})"


class Dish(models.Model):
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    receipt = models.TextField(blank=True)

    owner = models.ForeignKey(
        "account.Account", on_delete=models.SET_NULL, null=True, blank=True
    )
    is_public = models.BooleanField(default=False)

    calories = models.IntegerField()
    carbohydrates = models.IntegerField()
    proteins = models.IntegerField()
    fats = models.IntegerField()

    photo = models.ImageField(upload_to="dishes/", null=True, blank=True)

    products = models.ManyToManyField(
        Product, through="DishProduct", blank=True, related_name="dishes"
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["name", "owner"],
                condition=Q(owner__isnull=False),
                name="unique_dish_name_per_owner",
            ),
            models.UniqueConstraint(
                fields=["name"],
                condition=Q(owner__isnull=True),
                name="unique_dish_name_system",
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.calories}/{self.proteins}/{self.fats}/{self.carbohydrates})"


class DishProduct(models.Model):
    dish = models.ForeignKey(Dish, on_delete=models.CASCADE)
    product = models.ForeignKey(Product, on_delete=models.CASCADE)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["dish", "product"], name="unique_dish_product"
            )
        ]
