import { Link } from 'react-router-dom';
import { cx } from './cx';

/**
 * Small boxed item inside a window, e.g. one recent training. Clickable when `to` is given.
 * @param {React.ReactNode} title
 * @param {React.ReactNode} [subtitle]
 * @param {string} [to]
 * @param {string} [className] Outer layout only.
 */
export function Tile({ title, subtitle, to, className }) {
  const content = (
    <>
      <span className="font-display font-semibold text-frost">{title}</span>
      {subtitle && <span className="text-sm text-mist">{subtitle}</span>}
    </>
  );
  const box = 'grid gap-0.5 border border-system/16 bg-void/35 px-4 py-3';

  if (!to) return <div className={cx(box, className)}>{content}</div>;
  return (
    <Link
      to={to}
      className={cx(
        box,
        'hover:border-system/55 hover:bg-system/7 active:opacity-80',
        'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-gold',
        className,
      )}
    >
      {content}
    </Link>
  );
}
