import { formatValue } from './metricsFormat';

const FULL_GLASS_ML = 2000;

const drawingText = (value) => formatValue(value === '' ? null : value);

/** Props for the kit's Drawing by built-in metric name; each takes the field's value ('' when empty). */
export const drawingProps = {
  weight: (value) => ({ name: 'scale', text: drawingText(value) }),
  body_fat: (value) => ({ name: 'gauge', text: value === '' ? drawingText(value) : `${drawingText(value)}%`, share: Number(value) / 100 }),
  steps: () => ({ name: 'shoe' }),
  water: (value) => ({ name: 'glass', share: Number(value) / FULL_GLASS_ML }),
};
