/** A day's total of one nutrient ("calories", "proteins", "fats" or "carbohydrates"), AI photo estimates included. */
export const dayTotal = (meals, nutrient) =>
  meals.reduce((total, m) => total + (m[`total_${nutrient}`] || 0) + (m[`ai_${nutrient}`] || 0), 0);
