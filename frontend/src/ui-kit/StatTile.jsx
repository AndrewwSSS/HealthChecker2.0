import { Link } from 'react-router-dom';
import { cx } from './cx';
import { Icon } from './Icon';

/**
 * Big number with a label. Clickable when `to` is given.
 * @param {string|number} value
 * @param {string} [unit] Small text after the number, e.g. "kcal".
 * @param {string|number} [target] Where the value is heading: shows "92 → 90 kg"
 *   (value, arrow, target, unit) instead of "92 kg".
 * @param {string} [label] E.g. "Today's calories".
 * @param {string} [to] Route to open on click.
 * @param {'lg'|'md'} [size] md = a supporting number next to an lg one, e.g. protein next to calories.
 * @param {string} [icon] Name of an Icon, shown in a frame before the number (above it on phones with size md).
 * @param {boolean} [plain] No box around it (e.g. the big value on a goal card).
 * @param {string} [className] Outer layout only.
 */
export function StatTile({ value, unit, label, target, to, size = 'lg', icon, plain = false, className }) {
  const unitText = unit && <span className="ml-1 text-base font-normal text-mist">{unit}</span>;
  const number = cx('font-display leading-tight font-semibold tabular-nums', size === 'md' ? 'text-2xl sm:text-3xl' : 'text-4xl');
  const text = (
    <>
      {target == null ? (
        <span className={cx(number, 'text-frost')}>
          {value}
          {unitText}
        </span>
      ) : (
        <span className={cx(number, 'flex flex-wrap items-baseline gap-x-3')}>
          <span className="text-frost">{value}</span>
          {/* A drawn arrow, centred on the numbers (a → character sits on the baseline). */}
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="size-6 self-center text-system"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="square"
          >
            <path d="M3 12h17M14 6l6 6-6 6" />
          </svg>
          <span className="sr-only">to</span>
          <span className="text-mist">
            {target}
            {unitText}
          </span>
        </span>
      )}
      {label && <span className="text-sm text-mist">{label}</span>}
    </>
  );
  const content = icon ? (
    <span className={cx('flex gap-2 sm:items-center sm:gap-3', size === 'md' ? 'max-sm:flex-col' : 'items-center')}>
      <Icon name={icon} framed />
      <span className="grid gap-0.5">{text}</span>
    </span>
  ) : text;
  const box = plain ? 'grid gap-0.5' : 'grid h-full gap-0.5 border border-system/16 bg-void/45 px-4.5 py-3.5';

  if (!to) return <div className={cx(box, className)}>{content}</div>;
  return (
    <Link
      to={to}
      className={cx(
        box,
        'hover:border-system/55 hover:bg-system/7 active:scale-98',
        'motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-spring hover:-translate-y-0.5',
        'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-gold',
        className,
      )}
    >
      {content}
    </Link>
  );
}
