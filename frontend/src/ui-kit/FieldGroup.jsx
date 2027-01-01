import { cx } from './cx';
import { Icon } from './Icon';

/**
 * A titled group of fields, e.g. "Body" with weight and sleep.
 * @param {string} legend
 * @param {string} [icon] Name of an Icon shown before the legend.
 * @param {string} [className] Outer layout only; pass the grid for the fields here.
 */
export function FieldGroup({ legend, icon, className, children }) {
  return (
    <fieldset className={cx('m-0 min-w-0 content-start border-0 p-0', className)}>
      <legend className="mb-2 p-0 font-display font-semibold text-system">
        <span className="flex items-center gap-2">
          {icon && <Icon name={icon} />}
          {legend}
        </span>
      </legend>
      {children}
    </fieldset>
  );
}
