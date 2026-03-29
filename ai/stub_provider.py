from ai.base import BaseAIProvider, NutritionSuggestion


class StubAIProvider(BaseAIProvider):
    """Deterministic stub used in tests. Returns fixed values without any network calls."""

    STUB_CALORIES = 350
    STUB_PROTEINS = 25
    STUB_FATS = 12
    STUB_CARBOHYDRATES = 40
    STUB_EXPLANATION = "Stub AI response: estimated values for testing purposes."

    def suggest_dish_nutrition(self, *, name: str, description: str, receipt: str, products: list[str]) -> NutritionSuggestion:
        return NutritionSuggestion(
            calories=self.STUB_CALORIES,
            proteins=self.STUB_PROTEINS,
            fats=self.STUB_FATS,
            carbohydrates=self.STUB_CARBOHYDRATES,
            explanation=self.STUB_EXPLANATION,
        )

    def analyze_meal_photo(self, *, photo_bytes: bytes) -> NutritionSuggestion:
        return NutritionSuggestion(
            calories=self.STUB_CALORIES,
            proteins=self.STUB_PROTEINS,
            fats=self.STUB_FATS,
            carbohydrates=self.STUB_CARBOHYDRATES,
            explanation=self.STUB_EXPLANATION,
        )
