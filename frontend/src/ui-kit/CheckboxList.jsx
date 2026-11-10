import { cx } from './cx';

/**
 * A scrollable list where several items can be picked, e.g. a dish's ingredients.
 * Built from real check boxes: Tab moves between them, Space toggles one.
 * @param {string} label Group name.
 * @param {{value: string|number, label: string, description?: string}[]} options
 * @param {(string|number)[]} values Picked options.
 * @param {(values: (string|number)[]) => void} onChange
 * @param {React.ReactNode} [empty] Shown when there are no options.
 * @param {string} [className] Outer layout only.
 */
export function CheckboxList({ label, options, values, onChange, empty, className }) {
  const toggle = (value, checked) =>
    onChange(checked ? [...values, value] : values.filter((v) => v !== value));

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
                'flex cursor-pointer items-start gap-3 border-b border-system/10 px-3 py-2 last:border-b-0',
                'text-frost hover:bg-system/8 has-checked:bg-system/10',
                'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-gold',
              )}
            >
              <input
                type="checkbox"
                value={String(o.value)}
                checked={values.includes(o.value)}
                onChange={(e) => toggle(o.value, e.target.checked)}
                className="peer sr-only"
              />
              {/* The visible box; the real check box above is hidden but focusable. */}
              <span
                aria-hidden="true"
                className={cx(
                  'mt-1 grid size-4 shrink-0 place-items-center border border-system/55 text-[0.7rem] leading-none text-transparent',
                  'peer-checked:border-system peer-checked:bg-system/25 peer-checked:text-system peer-checked:shadow-glow',
                )}
              >
                ✓
              </span>
              <span className="grid gap-0.5">
                <span>{o.label}</span>
                {o.description && <span className="text-sm text-mist">{o.description}</span>}
              </span>
            </label>
          ))
        )}
      </div>
    </fieldset>
  );
}
