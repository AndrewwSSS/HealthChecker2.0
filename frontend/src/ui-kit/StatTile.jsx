import { Link } from 'react-router-dom';
import { cx } from './cx';

/**
 * Big number with a label. Clickable when `to` is given.
 * @param {string|number} value
 * @param {string} [unit] Small text after the number, e.g. "kcal".
 * @param {string} [label] E.g. "Today's calories".
 * @param {string} [to] Route to open on click.
 * @param {boolean} [plain] No box around it (e.g. the big value on a goal card).
 * @param {string} [className] Outer layout only.
 */
export function StatTile({ value, unit, label, to, plain = false, className }) {
  const content = (
    <>
      <span className="font-display text-4xl leading-tight font-semibold text-frost tabular-nums text-shadow-glow">
        {value}
        {unit && <span className="ml-1 text-base font-normal text-mist text-shadow-none">{unit}</span>}
      </span>
      {label && <span className="text-sm text-mist">{label}</span>}
    </>
  );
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
