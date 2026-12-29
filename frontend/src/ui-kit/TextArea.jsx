import { useId } from 'react';
import { cx } from './cx';
import { FieldError } from './FieldError';
import { inputClasses } from './TextField';

/**
 * Label + multi-line input. Looks like TextField.
 * @param {string} label
 * @param {number} [rows=4]
 * @param {number} [maxLength] Also shows a "12 / 500" counter when `value` is given.
 * @param {string} [error] Marks the field as invalid and shows this text under it.
 * @param {string} [className] Outer layout only.
 * Other props go to the <textarea> (name, value, onChange…).
 */
export function TextArea({ label, id, rows = 4, maxLength, value, error, className, ...props }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const counterId = `${inputId}-count`;
  const errorId = `${inputId}-error`;
  const showCounter = maxLength != null && typeof value === 'string';

  return (
    <div className={cx('grid gap-1.5', className)}>
      <label htmlFor={inputId} className="font-display text-sm text-mist">
        {label}
      </label>
      <textarea
        id={inputId}
        rows={rows}
        maxLength={maxLength}
        value={value}
        aria-invalid={Boolean(error)}
        aria-describedby={cx(error && errorId, showCounter && counterId) || undefined}
        className={cx(inputClasses, 'block resize-y')}
        {...props}
      />
      <FieldError id={errorId}>{error}</FieldError>
      {showCounter && (
        <span id={counterId} className="justify-self-end font-display text-xs text-mist tabular-nums">
          {value.length} / {maxLength}
        </span>
      )}
    </div>
  );
}
