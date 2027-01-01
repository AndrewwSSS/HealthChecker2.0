import { cx } from './cx';
import { Icon } from './Icon';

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
 * Row with text on the left and a value on the right. With details, the subtitle gets its own column on wide screens.
 * @param {React.ReactNode} title
 * @param {React.ReactNode} [subtitle]
 * @param {string} [icon] Name of an Icon, shown in a frame before the text.
 * @param {string} [photo] Image URL, shown as a small thumbnail after the text.
 * @param {React.ReactNode} [details] E.g. chips. Right of the text, or under it on phones.
 * @param {React.ReactNode} [aside] E.g. a Chip or an ActionMenu.
 */
export function ListRow({ title, subtitle, icon, photo, details, aside }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      {icon && <Icon name={icon} framed />}
      <div className="grid min-w-0 flex-1 gap-2 sm:flex sm:items-center sm:gap-4">
        <span className={cx('grid min-w-0 flex-1', details && 'lg:grid-cols-2 lg:items-baseline lg:gap-4')}>
          <span className="font-display font-semibold text-frost">{title}</span>
          {subtitle && <span className="text-sm text-mist">{subtitle}</span>}
        </span>
        {photo && <img src={photo} alt="" loading="lazy" className="size-12 border border-system/16 object-cover" />}
        {details && <div className="sm:w-72">{details}</div>}
      </div>
      {aside
        ? <span className="shrink-0">{aside}</span>
        // The space of an ActionMenu, so the details line up with rows that have one.
        : details && <span className="hidden w-8 shrink-0 pointer-coarse:w-11 sm:block" />}
    </li>
  );
}
