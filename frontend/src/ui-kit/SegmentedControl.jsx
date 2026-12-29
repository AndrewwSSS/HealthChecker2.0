import { useId } from 'react';
import { cx } from './cx';

/**
 * A row of options where one is selected, e.g. a filter. Built from real radio
 * buttons, so arrow keys and screen readers work as usual.
 * @param {string} label Group name (shown before the options).
 * @param {{value: string, label: string}[]} options
 * @param {string} value
 * @param {(value: string) => void} onChange
 * @param {string} [className] Outer layout only.
 */
export function SegmentedControl({ label, options, value, onChange, className }) {
  const name = useId();

  return (
    <fieldset className={cx('m-0 flex flex-wrap items-center gap-2 border-0 p-0', className)}>
      <legend className="float-left mr-2 p-0 font-display text-sm text-mist">{label}</legend>
      {options.map((o) => (
        <label
          key={o.value}
          className={cx(
            'inline-flex cursor-pointer items-center border px-4 py-1.5 font-display text-sm pointer-coarse:min-h-11',
            'has-checked:border-system has-checked:bg-system/10 has-checked:text-system',
            'border-system/16 text-mist hover:border-system/55 hover:text-frost active:bg-system/16',
            'has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-gold',
          )}
        >
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
            className="sr-only"
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}
