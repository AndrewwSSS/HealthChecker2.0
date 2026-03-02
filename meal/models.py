from django.db import models
from django.db.models import F, ExpressionWrapper, Sum
from django.forms import FloatField

class MealQuerySet(models.QuerySet):
    def with_totals(self):
      return self.annotate(
            total_calories=Sum(
                ExpressionWrapper(
                    F("mealdish__dish__calories") * F("mealdish__grams") / 100,
                    output_field=FloatField(),
                )
            ),
            total_carbohydrates=Sum(
                ExpressionWrapper(
                    F("mealdish__dish__carbohydrates") * F("mealdish__grams") / 100,
                    output_field=FloatField(),
                )
            ),
            total_proteins=Sum(
                ExpressionWrapper(
                    F("mealdish__dish__proteins") * F("mealdish__grams") / 100,
                    output_field=FloatField(),
                )
            ),
            total_fats=Sum(
                ExpressionWrapper(
                    F("mealdish__dish__fats") * F("mealdish__grams") / 100,
                    output_field=FloatField(),
                )
            ),
        )


class Meal(models.Model):
    date = models.DateTimeField()
    user = models.ForeignKey(
        "account.Account",
        on_delete=models.CASCADE,
        related_name="meals"
    )
    objects = MealQuerySet.as_manager()

    dishes = models.ManyToManyField(
        "dish.Dish",
        related_name="meals",
        through="MealDish",
    )


class MealDish(models.Model):
    meal = models.ForeignKey(Meal, on_delete=models.CASCADE)
    dish = models.ForeignKey("dish.Dish", on_delete=models.CASCADE)
    grams = models.PositiveIntegerField()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["meal", "dish"], name="unique_meal_dish")
        ]
