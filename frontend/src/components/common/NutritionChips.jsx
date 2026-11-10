import { Chip } from '../../ui-kit';

const round = (n) => Math.round(Number(n) || 0);

/**
 * Calories and macros as chips: "420 kcal", "P 32 g", "F 12 g", "C 48 g".
 * Values left out (null/undefined) are not shown.
 */
export default function NutritionChips({ calories, proteins, fats, carbohydrates, className }) {
  const macros = [
    ['P', 'protein', proteins],
    ['F', 'fat', fats],
    ['C', 'carbs', carbohydrates],
  ].filter(([, , value]) => value != null);

  return (
    <div className={`flex flex-wrap gap-1.5 ${className ?? ''}`}>
      {calories != null && <Chip tone="system">{round(calories)} kcal</Chip>}
      {macros.map(([short, name, value]) => (
        <Chip key={short}>
          <abbr title={name} className="no-underline">{short}</abbr> {round(value)} g
        </Chip>
      ))}
    </div>
  );
}
