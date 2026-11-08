from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass
class NutritionSuggestion:
    calories: int
    proteins: int
    fats: int
    carbohydrates: int
    explanation: str


class BaseAIProvider(ABC):
    """Universal interface for AI-powered nutrition analysis.
    Implement this class to add a new AI backend (OpenAI, Gemini, etc.).
    """

    @abstractmethod
    def suggest_dish_nutrition(
        self,
        *,
        name: str,
        description: str,
        receipt: str,
        products: list[str],
    ) -> NutritionSuggestion:
        """Analyze a dish definition and suggest nutritional values per 100g."""

    @abstractmethod
    def analyze_meal_photo(self, *, photo_bytes: bytes) -> NutritionSuggestion:
        """Analyze a meal photo and return total nutritional values for the visible meal."""
