from django.db import models
from django.db.models import ExpressionWrapper, F, FloatField, OuterRef, Subquery, Sum, Value
from django.db.models.functions import Coalesce


class MealType(models.TextChoices):
    BREAKFAST = "breakfast"
    LUNCH = "lunch"
    DINNER = "dinner"
    SNACK = "snack"


class MealQuerySet(models.QuerySet):
    def with_totals(self):
        def _product_sum(field):
            return Subquery(
                MealProduct.objects.filter(meal=OuterRef("pk"))
                .values("meal")
                .annotate(
                    total=Sum(
                        ExpressionWrapper(
                            F(f"{field}_snapshot") * F("grams") / 100.0,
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
                            F(f"{field}_snapshot") * F("grams") / 100.0,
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
    meal_type = models.CharField(
        max_length=10, choices=MealType.choices, default=MealType.SNACK
    )
    user = models.ForeignKey(
        "account.Account", on_delete=models.CASCADE, related_name="meals"
    )

    is_ai_calculated = models.BooleanField(default=False)
    ai_calories = models.FloatField(null=True, blank=True)
    ai_proteins = models.FloatField(null=True, blank=True)
    ai_fats = models.FloatField(null=True, blank=True)
    ai_carbohydrates = models.FloatField(null=True, blank=True)
    ai_explanation = models.TextField(blank=True)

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
    product = models.ForeignKey("dish.Product", on_delete=models.SET_NULL, null=True, blank=True)
    grams = models.PositiveIntegerField()
    name_snapshot = models.CharField(max_length=255, default="")
    calories_snapshot = models.FloatField(default=0)
    proteins_snapshot = models.FloatField(default=0)
    fats_snapshot = models.FloatField(default=0)
    carbohydrates_snapshot = models.FloatField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["meal", "product"], name="unique_meal_product"
            )
        ]


class MealDish(models.Model):
    meal = models.ForeignKey(Meal, on_delete=models.CASCADE)
    dish = models.ForeignKey("dish.Dish", on_delete=models.SET_NULL, null=True, blank=True)
    grams = models.PositiveIntegerField()
    name_snapshot = models.CharField(max_length=255, default="")
    calories_snapshot = models.FloatField(default=0)
    proteins_snapshot = models.FloatField(default=0)
    fats_snapshot = models.FloatField(default=0)
    carbohydrates_snapshot = models.FloatField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["meal", "dish"], name="unique_meal_dish"
            )
        ]


class SavedMeal(models.Model):
    user = models.ForeignKey(
        "account.Account", on_delete=models.CASCADE, related_name="saved_meals"
    )
    name = models.CharField(max_length=100)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "name"], name="unique_saved_meal_name_per_user"
            )
        ]


class SavedMealProduct(models.Model):
    saved_meal = models.ForeignKey(
        SavedMeal, on_delete=models.CASCADE, related_name="saved_products"
    )
    product = models.ForeignKey("dish.Product", on_delete=models.SET_NULL, null=True, blank=True)
    grams = models.PositiveIntegerField()
    name_snapshot = models.CharField(max_length=255, default="")
    calories_snapshot = models.FloatField(default=0)
    proteins_snapshot = models.FloatField(default=0)
    fats_snapshot = models.FloatField(default=0)
    carbohydrates_snapshot = models.FloatField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["saved_meal", "product"], name="unique_saved_meal_product"
            )
        ]


class SavedMealDish(models.Model):
    saved_meal = models.ForeignKey(
        SavedMeal, on_delete=models.CASCADE, related_name="saved_dishes"
    )
    dish = models.ForeignKey("dish.Dish", on_delete=models.SET_NULL, null=True, blank=True)
    grams = models.PositiveIntegerField()
    name_snapshot = models.CharField(max_length=255, default="")
    calories_snapshot = models.FloatField(default=0)
    proteins_snapshot = models.FloatField(default=0)
    fats_snapshot = models.FloatField(default=0)
    carbohydrates_snapshot = models.FloatField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["saved_meal", "dish"], name="unique_saved_meal_dish"
            )
        ]
