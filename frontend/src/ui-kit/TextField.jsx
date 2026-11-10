import { useId } from 'react';
import { cx } from './cx';

// Shared with TextArea and kept in one place so the fields look the same.
export const inputClasses =
  'min-h-11 w-full rounded-none border border-system/16 bg-void/60 px-3 py-2 font-body text-base text-frost ' +
  'placeholder:text-mist/55 hover:border-system/55 focus:border-system focus:shadow-glow focus:outline-none autofill-dark';

/**
 * Label + input.
 * @param {string} label
 * @param {React.ReactNode} [end] Content inside the right edge of the input (e.g. a small button).
 * @param {string} [className] Outer layout only.
 * Other props go to the <input> (name, value, onChange, type, autoComplete…).
 */
export function TextField({ label, id, end, className, ...props }) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <div className={cx('grid gap-1.5', className)}>
      <label htmlFor={inputId} className="font-display text-sm text-mist">
        {label}
      </label>
      <div className="relative">
        <input id={inputId} className={cx(inputClasses, end && 'pr-20')} {...props} />
        {end && <div className="absolute inset-y-0 right-0 flex items-center pr-2">{end}</div>}
      </div>
    </div>
  );
}
