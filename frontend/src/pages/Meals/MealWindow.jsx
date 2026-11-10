import { useState } from 'react';
import NutritionChips from '../../components/common/NutritionChips';
import { Button, Chip, List, ListRow, Text, TextField, Window } from '../../ui-kit';

const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const round = (n) => Math.round(n ?? 0);

function GramsForm({ item, onSave, onCancel }) {
  const [grams, setGrams] = useState(String(item.grams));
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const g = Number(grams);
    if (!Number.isInteger(g) || g < 1 || g > 9999) { setError('Use a whole number from 1 to 9999.'); return; }
    if (g === item.grams) onCancel();
    else onSave(g);
  };

  return (
    <li className="py-2.5">
      <form onSubmit={handleSubmit} noValidate className="grid gap-2 sm:flex sm:items-end">
        <TextField
          label={`Grams of ${item.name}`}
          type="number"
          value={grams}
          onChange={(e) => { setGrams(e.target.value); setError(''); }}
          onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }}
          min={1}
          max={9999}
          step={1}
          autoFocus
          className="min-w-40 flex-1"
        />
        {/* Normal size: same height as the field, so they line up with it. Below sm they go under it, together. */}
        <div className="flex gap-2">
          <Button type="submit">Save</Button>
          <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        </div>
      </form>
      {error && <Text tone="danger" size="sm" role="alert" className="mt-1.5">{error}</Text>}
    </li>
  );
}

/** One meal: its items, the AI estimate, and the actions. */
export default function MealWindow({ meal, onAddItem, onUpdateItem, onRemoveItem, onAnalyze, onSaveTemplate, onDelete }) {
  const [editingKey, setEditingKey] = useState(null);

  const type = capitalize(meal.meal_type);
  const kcal = (meal.total_calories || 0) + (meal.ai_calories || 0);
  const hasAi = meal.ai_calories > 0;
  const items = [
    ...(meal.products || []).map((p) => ({ ...p, kind: 'product' })),
    ...(meal.dishes || []).map((d) => ({ ...d, kind: 'dish' })),
  ];

  return (
    <Window title={type} action={<Chip tone="system">{round(kcal)} kcal</Chip>}>
      {items.length > 0 && (
        <NutritionChips
          proteins={meal.total_proteins}
          fats={meal.total_fats}
          carbohydrates={meal.total_carbohydrates}
          className="mb-2"
        />
      )}

      {items.length === 0 && !hasAi ? (
        <Text tone="muted">No items yet. Add a product or a dish.</Text>
      ) : (
        <List label={`${type} items`}>
          {items.map((item, i) => {
            // id is null when the product or dish was deleted later, so the position keeps keys unique.
            const key = `${item.kind}-${item.id}-${i}`;
            if (key === editingKey) {
              return (
                <GramsForm
                  key={key}
                  item={item}
                  onCancel={() => setEditingKey(null)}
                  onSave={(grams) => { setEditingKey(null); onUpdateItem(meal, item, grams); }}
                />
              );
            }
            return (
              <ListRow
                key={key}
                title={item.name}
                subtitle={`${item.grams} g, ${round(item.calories)} kcal${item.kind === 'dish' ? ', dish' : ''}`}
                aside={
                  <span className="flex gap-1.5">
                    <Button size="sm" variant="ghost" onClick={() => setEditingKey(key)} aria-label={`Edit grams of ${item.name}`}>
                      Edit
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => onRemoveItem(meal, item)} aria-label={`Remove ${item.name}`}>
                      Remove
                    </Button>
                  </span>
                }
              />
            );
          })}
        </List>
      )}

      {hasAi && (
        <div className="mt-3 grid gap-2 border border-system/16 bg-void/40 p-3">
          <Text size="sm" tone="system">AI estimate from a photo</Text>
          <NutritionChips
            calories={meal.ai_calories}
            proteins={meal.ai_proteins}
            fats={meal.ai_fats}
            carbohydrates={meal.ai_carbohydrates}
          />
          {meal.ai_explanation && <Text tone="muted" size="sm">{meal.ai_explanation}</Text>}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => onAddItem(meal, 'product')} aria-label={`Add product to ${type}`}>Add product</Button>
        <Button size="sm" variant="ghost" onClick={() => onAddItem(meal, 'dish')} aria-label={`Add dish to ${type}`}>Add dish</Button>
        <Button size="sm" variant="ghost" onClick={() => onAnalyze(meal)} aria-label={`Analyze photo of ${type}`}>Analyze photo</Button>
        <Button size="sm" variant="ghost" onClick={() => onSaveTemplate(meal)} aria-label={`Save as template: ${type}`}>Save as template</Button>
        <Button size="sm" variant="danger" onClick={() => onDelete(meal)} aria-label={`Delete ${type}`}>Delete</Button>
      </div>
    </Window>
  );
}
