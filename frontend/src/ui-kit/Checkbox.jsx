import { CheckMark } from './CheckMark';
import { cx } from './cx';

/**
 * One check box with a label, e.g. "Done" for a set or "Public" for a template.
 * @param {React.ReactNode} label
 * @param {React.ReactNode} [description] Smaller grey text under the label.
 * @param {string} [className] Outer layout only.
 * Other props go to the <input type="checkbox"> (checked, onChange, disabled…).
 */
export function Checkbox({ label, description, className, ...props }) {
  return (
    <label
      className={cx(
        'inline-flex cursor-pointer items-start gap-3 text-frost',
        'has-disabled:cursor-not-allowed has-disabled:opacity-50',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold',
        className,
      )}
    >
      <input type="checkbox" className="peer sr-only" {...props} />
      <CheckMark />
      <span className="grid gap-0.5">
        <span>{label}</span>
        {description && <span className="text-sm text-mist">{description}</span>}
      </span>
    </label>
  );
}
