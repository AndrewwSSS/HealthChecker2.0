import base64
import json

from openai import OpenAI

from ai.base import BaseAIProvider, NutritionSuggestion

_NUTRITION_SCHEMA = {
    "type": "object",
    "properties": {
        "calories": {"type": "integer"},
        "proteins": {"type": "integer"},
        "fats": {"type": "integer"},
        "carbohydrates": {"type": "integer"},
        "explanation": {"type": "string"},
    },
    "required": ["calories", "proteins", "fats", "carbohydrates", "explanation"],
    "additionalProperties": False,
}

_SYSTEM_DISH = (
    "You are a professional nutritionist. "
    "Given a dish name, description, cooking receipt, and a list of ingredients, "
    "estimate the nutritional values per 100g of the final dish. "
    "Reply ONLY with valid JSON matching the provided schema. "
    "Include a brief explanation in English describing your reasoning."
)

_SYSTEM_PHOTO = (
    "You are a professional nutritionist. "
    "Analyze the meal shown in the image and estimate its TOTAL nutritional content "
    "(for the entire visible portion). "
    "Reply ONLY with valid JSON matching the provided schema. "
    "Include a detailed explanation listing each identified food item, "
    "its approximate weight, and its individual nutritional contribution "
    "(e.g. 'Potato approximately 150g = 116 kcal, 2g protein, 0g fat, 26g carbs'). "
    "Sum all items to get the totals."
)


class OpenAIProvider(BaseAIProvider):
    def __init__(self, api_key: str, model: str = "gpt-4o"):
        self._client = OpenAI(api_key=api_key)
        self._model = model

    def suggest_dish_nutrition(
        self,
        *,
        name: str,
        description: str,
        receipt: str,
        products: list[str],
    ) -> NutritionSuggestion:
        products_text = "\n".join(f"- {p}" for p in products) if products else "No specific ingredients listed."
        user_message = (
            f"Dish name: {name}\n"
            f"Description: {description or 'N/A'}\n"
            f"Receipt/cooking instructions: {receipt or 'N/A'}\n"
            f"Ingredients:\n{products_text}"
        )

        response = self._client.chat.completions.create(
            model=self._model,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": _SYSTEM_DISH},
                {"role": "user", "content": user_message},
            ],
        )

        data = json.loads(response.choices[0].message.content)
        return NutritionSuggestion(
            calories=int(data["calories"]),
            proteins=int(data["proteins"]),
            fats=int(data["fats"]),
            carbohydrates=int(data["carbohydrates"]),
            explanation=str(data["explanation"]),
        )

    def analyze_meal_photo(self, *, photo_bytes: bytes) -> NutritionSuggestion:
        b64 = base64.b64encode(photo_bytes).decode("utf-8")

        response = self._client.chat.completions.create(
            model=self._model,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": _SYSTEM_PHOTO},
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/jpeg;base64,{b64}"},
                        },
                        {"type": "text", "text": "Analyze this meal and provide nutritional information."},
                    ],
                },
            ],
        )

        data = json.loads(response.choices[0].message.content)
        return NutritionSuggestion(
            calories=int(data["calories"]),
            proteins=int(data["proteins"]),
            fats=int(data["fats"]),
            carbohydrates=int(data["carbohydrates"]),
            explanation=str(data["explanation"]),
        )
