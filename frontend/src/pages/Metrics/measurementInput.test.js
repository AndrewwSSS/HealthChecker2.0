import { expect, test } from 'vitest';
import { toMeasurements } from './measurementInput';

test('numbers are saved, an emptied field deletes its value, and anything else is left out', () => {
  expect(toMeasurements({
    weight: '80.5', steps: 0, waist: '', neck: undefined, chest: null, hips: '-5', calf: 'abc',
  })).toEqual({ weight: 80.5, steps: 0, waist: null });
});
