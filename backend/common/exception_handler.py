from django.db import IntegrityError
from rest_framework.exceptions import ValidationError
from rest_framework.views import exception_handler as drf_exception_handler

# Services check for duplicates before saving, but two identical requests at the
# same moment can both pass that check; the database's unique rule then stops the
# second one. These messages turn that into a normal 400 instead of a server error.
# Keys are UniqueConstraint names from the models (a test checks they exist).
UNIQUE_RULE_ERRORS = {
    "unique_product_name_per_owner": {"name": ["You already have a product with this name."]},
    "unique_product_name_system": {"name": ["A system product with this name already exists."]},
    "unique_dish_name_per_owner": {"name": ["You already have a dish with this name."]},
    "unique_dish_name_system": {"name": ["A system dish with this name already exists."]},
    "unique_dish_product": ["This product is already in the dish."],
    "unique_exercise_name_per_owner": {"name": ["You already have an exercise with this name."]},
    "unique_exercise_name_system": {"name": ["A system exercise with this name already exists."]},
    "unique_saved_training_name_per_user": {"name": ["You already have a saved training with this name."]},
    "unique_measurement_type_name_per_owner": {"name": ["You already have a measurement type with this name."]},
    "unique_measurement_type_name_system": {"name": ["A system measurement type with this name already exists."]},
    "unique_daily_metrics_record": ["This day was just saved. Please try again."],
    "unique_measurement_value_per_record": ["This value was just saved. Please try again."],
    "unique_meal_product": ["This product is already in this meal. Change its grams instead."],
    "unique_meal_dish": ["This dish is already in this meal. Change its grams instead."],
    "unique_saved_meal_name_per_user": {"name": ["You already have a template with this name."]},
    "unique_saved_meal_product": ["This product is already in this template."],
    "unique_saved_meal_dish": ["This dish is already in this template."],
}


def unique_rule_name(exc: IntegrityError) -> str | None:
    """The name of the database rule that was broken, if the driver reports it."""
    diag = getattr(exc.__cause__, "diag", None)
    return getattr(diag, "constraint_name", None)


def exception_handler(exc, context):
    """DRF's handler, plus readable 400s for duplicates that slipped past a check.

    Any other database error is left alone, so real bugs still show as 500.
    """
    if isinstance(exc, IntegrityError):
        errors = UNIQUE_RULE_ERRORS.get(unique_rule_name(exc))
        if errors is not None:
            exc = ValidationError(errors)
    return drf_exception_handler(exc, context)
