import { useId } from 'react';
import { cx } from './cx';
import { FieldError } from './FieldError';
import { fieldClasses } from './TextField';

/**
 * Label + native select (keyboard and screen readers work as usual).
 * @param {string} label
 * @param {{value: string, label: string}[]} options
 * @param {string} [error] Marks the field as invalid and shows this text under it.
 * @param {string} [className] Outer layout only.
 * Other props go to the <select> (value, onChange, name…).
 */
export function Select({ label, options, id, error, className, ...props }) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const errorId = `${selectId}-error`;

  return (
    <div className={cx('grid gap-1.5', className)}>
      <label htmlFor={selectId} className="font-display text-sm text-mist">
        {label}
      </label>
      <div className="relative">
        <select
          id={selectId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={cx(fieldClasses, 'cursor-pointer appearance-none pr-10 pl-3')}
          {...props}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value} className="bg-glass text-frost">
              {o.label}
            </option>
          ))}
        </select>
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-system">
          ▾
        </span>
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
