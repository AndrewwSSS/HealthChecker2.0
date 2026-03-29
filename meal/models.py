from django.db import models
from django.db.models import ExpressionWrapper, F, FloatField, OuterRef, Subquery, Sum, Value
from django.db.models.functions import Coalesce


class MealQuerySet(models.QuerySet):
    def with_totals(self):
        def _product_sum(field):
            return Subquery(
                MealProduct.objects.filter(meal=OuterRef("pk"))
                .values("meal")
                .annotate(
                    total=Sum(
                        ExpressionWrapper(
                            F(f"product__{field}") * F("grams") / 100.0,
                            output_field=FloatField(),
                        )
                    )
                )
                .values("total")[:1],
                output_field=FloatField(),
            )

        def _dish_sum(field):
            return Subquery(
                MealDish.objects.filter(meal=OuterRef("pk"))
                .values("meal")
                .annotate(
                    total=Sum(
                        ExpressionWrapper(
                            F(f"dish__{field}") * F("grams") / 100.0,
                            output_field=FloatField(),
                        )
                    )
                )
                .values("total")[:1],
                output_field=FloatField(),
            )

        null_float = Value(0.0, output_field=FloatField())

        return self.annotate(
            total_calories=Coalesce(_product_sum("calories"), null_float) + Coalesce(_dish_sum("calories"), null_float),
            total_carbohydrates=Coalesce(_product_sum("carbohydrates"), null_float) + Coalesce(_dish_sum("carbohydrates"), null_float),
            total_proteins=Coalesce(_product_sum("proteins"), null_float) + Coalesce(_dish_sum("proteins"), null_float),
            total_fats=Coalesce(_product_sum("fats"), null_float) + Coalesce(_dish_sum("fats"), null_float),
        )


class Meal(models.Model):
    date = models.DateTimeField()
    user = models.ForeignKey(
        "account.Account", on_delete=models.CASCADE, related_name="meals"
    )
    objects = MealQuerySet.as_manager()

    products = models.ManyToManyField(
        "dish.Product",
        related_name="meals",
        through="MealProduct",
    )
    dishes = models.ManyToManyField(
        "dish.Dish",
        related_name="meals",
        through="MealDish",
    )


class MealProduct(models.Model):
    meal = models.ForeignKey(Meal, on_delete=models.CASCADE)
    product = models.ForeignKey("dish.Product", on_delete=models.CASCADE)
    grams = models.PositiveIntegerField()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["meal", "product"], name="unique_meal_product"
            )
        ]


class MealDish(models.Model):
    meal = models.ForeignKey(Meal, on_delete=models.CASCADE)
    dish = models.ForeignKey("dish.Dish", on_delete=models.CASCADE)
    grams = models.PositiveIntegerField()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["meal", "dish"], name="unique_meal_dish"
            )
        ]
