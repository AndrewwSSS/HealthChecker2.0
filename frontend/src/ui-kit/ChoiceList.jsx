import { useId } from 'react';
import { cx } from './cx';

/**
 * A scrollable list where one item is picked, e.g. a search result.
 * Built from real radio buttons, so arrow keys and screen readers work as usual.
 * @param {string} label Group name.
 * @param {{value: string|number, label: string, description?: string}[]} options
 * @param {string|number|null} value Picked option, or null.
 * @param {(value: string|number) => void} onChange
 * @param {React.ReactNode} [empty] Shown when there are no options.
 * @param {string} [className] Outer layout only.
 */
export function ChoiceList({ label, options, value, onChange, empty, className }) {
  const name = useId();

  return (
    <fieldset className={cx('m-0 grid min-w-0 gap-1.5 border-0 p-0', className)}>
      <legend className="mb-1.5 p-0 font-display text-sm text-mist">{label}</legend>
      <div className="max-h-56 overflow-y-auto border border-system/16 bg-void/60">
        {options.length === 0 ? (
          <p className="px-3 py-3 text-sm text-mist">{empty}</p>
        ) : (
          options.map((o) => (
            <label
              key={o.value}
              className={cx(
                'grid cursor-pointer gap-0.5 border-b border-system/10 px-3 py-2 last:border-b-0',
                'text-frost hover:bg-system/8',
                'has-checked:bg-system/14 has-checked:shadow-[inset_3px_0_0_var(--color-system)]',
                'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-gold',
              )}
            >
              <input
                type="radio"
                name={name}
                value={String(o.value)}
                checked={value === o.value}
                onChange={() => onChange(o.value)}
                className="sr-only"
              />
              <span>{o.label}</span>
              {o.description && <span className="text-sm text-mist">{o.description}</span>}
            </label>
          ))
        )}
      </div>
    </fieldset>
  );
}
