import { useId, useRef } from 'react';
import { cx } from './cx';
import { FieldError } from './FieldError';
import { StepButtons } from './StepButtons';

// Shared with TextArea and Select, so all fields look the same.
// mist/65 keeps the border at 3:1 contrast or more on every surface (WCAG 1.4.11).
export const fieldClasses =
  'min-h-11 w-full rounded-none border border-mist/65 bg-void/60 py-2 font-body text-base text-frost ' +
  'hover:border-system focus:border-system focus:shadow-glow focus:outline-none ' +
  'aria-invalid:border-danger aria-invalid:focus:shadow-glow-danger';

export const inputClasses = `${fieldClasses} px-3 placeholder:text-mist/80 autofill-dark no-spinner`;

/**
 * Label + input.
 * @param {string} label
 * @param {React.ReactNode} [end] Content inside the right edge of the input (e.g. a small button).
 * @param {boolean} [stepper] Up and down arrows, for number inputs with small values (reps, seconds).
 *   Other number inputs show no arrows.
 * @param {string} [hint] Small text under the input. '' keeps its space empty, so the layout doesn't jump when it appears.
 * @param {string} [hintLabel] Read before the hint by screen readers, when the hint is short, e.g. only a date.
 * @param {string} [error] Marks the field as invalid and shows this text under it.
 * @param {string} [className] Outer layout only.
 * Other props go to the <input> (name, value, onChange, type, autoComplete…).
 */
export function TextField({ label, id, end, stepper = false, hint, hintLabel, error, className, ...props }) {
  const autoId = useId();
  const inputRef = useRef(null);
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  return (
    <div className={cx('grid gap-1.5', className)}>
      <label htmlFor={inputId} className="font-display text-sm text-mist">
        {label}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={[error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined}
          className={cx(inputClasses, end && 'pr-20', stepper && 'pr-10')}
          {...props}
        />
        {end && <div className="absolute inset-y-0 right-0 flex items-center pr-2">{end}</div>}
        {stepper && <StepButtons inputRef={inputRef} disabled={props.disabled} />}
      </div>
      {hint != null && (
        <p id={hintId} className="-mt-1 min-h-4 text-xs text-mist">
          {hint && hintLabel && <span className="sr-only">{hintLabel} </span>}
          {hint}
        </p>
      )}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
