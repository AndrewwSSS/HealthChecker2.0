import { useState } from 'react';
import { mealsApi } from '../../api/meals';
import { sanitizeFormData } from '../../utils/sanitize';
import { apiErrorMessage } from '../../utils/apiErrors';
import NutritionChips from '../../components/common/NutritionChips';
import { Alert, Button, Dialog, FileField, Text } from '../../ui-kit';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // same limit as the backend
const PHOTO_TYPES = 'image/jpeg,image/png,image/webp';

/**
 * Photo → AI guess → Apply. Nothing is saved until Apply.
 * Rendered only while open, so every opening starts empty.
 */
export default function PhotoAnalyzeDialog({ meal, onClose, onApplied }) {
  const [photo, setPhoto] = useState(null);
  const [guess, setGuess] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const choosePhoto = (e) => {
    const file = e.target.files[0] || null;
    setGuess(null);
    setError('');
    if (file && file.size > MAX_PHOTO_BYTES) {
      setPhoto(null);
      setError('The photo must be 10 MB or smaller.');
      return;
    }
    setPhoto(file);
  };

  const analyze = async () => {
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('photo', photo);
      const res = await mealsApi.analyzePhoto(meal.id, fd);
      setGuess(res.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'The analysis failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const apply = async () => {
    setBusy(true);
    setError('');
    try {
      const { calories, proteins, fats, carbohydrates, explanation } = guess;
      await mealsApi.updateAiNutrition(meal.id, sanitizeFormData({ calories, proteins, fats, carbohydrates, explanation }));
      onApplied();
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save the result. Please try again.'));
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Analyze meal photo"
      actions={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          {guess ? (
            <Button size="sm" onClick={apply} disabled={busy}>{busy ? 'Saving…' : 'Apply'}</Button>
          ) : (
            <Button size="sm" onClick={analyze} disabled={!photo || busy}>{busy ? 'Analyzing…' : 'Analyze'}</Button>
          )}
        </>
      }
    >
      <div className="grid gap-4">
        <Text tone="muted" size="sm">
          The AI estimates calories and macros from the photo. You can check the result before saving it.
        </Text>
        <FileField label="Choose photo" accept={PHOTO_TYPES} file={photo} onChange={choosePhoto} />
        {guess && (
          <div className="grid gap-2 border border-system/16 bg-void/40 p-4">
            <Text size="sm" tone="system">AI estimate</Text>
            <NutritionChips
              calories={guess.calories}
              proteins={guess.proteins}
              fats={guess.fats}
              carbohydrates={guess.carbohydrates}
            />
            {guess.explanation && <Text tone="muted" size="sm">{guess.explanation}</Text>}
          </div>
        )}
        {error && <Alert>{error}</Alert>}
      </div>
    </Dialog>
  );
}
