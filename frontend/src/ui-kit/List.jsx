import { cx } from './cx';

/**
 * List with dividers between rows. Children are ListRow.
 * @param {string} [label] Accessible name, if the list has no visible heading nearby.
 * @param {string} [className] Outer layout only.
 */
export function List({ label, className, children }) {
  return (
    <ul aria-label={label} className={cx('divide-y divide-system/16', className)}>
      {children}
    </ul>
  );
}

/**
 * Row with text on the left and a value on the right.
 * @param {React.ReactNode} title
 * @param {React.ReactNode} [subtitle]
 * @param {React.ReactNode} [aside] E.g. a Chip.
 */
export function ListRow({ title, subtitle, aside }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <span className="grid min-w-0">
        <span className="font-display font-semibold text-frost">{title}</span>
        {subtitle && <span className="text-sm text-mist">{subtitle}</span>}
      </span>
      {aside && <span className="shrink-0">{aside}</span>}
    </li>
  );
}
