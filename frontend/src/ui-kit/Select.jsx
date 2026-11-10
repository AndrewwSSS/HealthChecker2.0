import { useId } from 'react';
import { cx } from './cx';

/**
 * Label + native select (keyboard and screen readers work as usual).
 * @param {string} label
 * @param {{value: string, label: string}[]} options
 * @param {string} [className] Outer layout only.
 * Other props go to the <select> (value, onChange, name…).
 */
export function Select({ label, options, id, className, ...props }) {
  const autoId = useId();
  const selectId = id ?? autoId;

  return (
    <div className={cx('grid gap-1.5', className)}>
      <label htmlFor={selectId} className="font-display text-sm text-mist">
        {label}
      </label>
      <div className="relative">
        <select
          id={selectId}
          className={cx(
            'min-h-11 w-full cursor-pointer appearance-none rounded-none border border-system/16 bg-void/60 py-2 pr-10 pl-3',
            'font-body text-base text-frost hover:border-system/55 focus:border-system focus:shadow-glow focus:outline-none',
          )}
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
    </div>
  );
}
