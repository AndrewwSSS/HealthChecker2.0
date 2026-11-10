import { Link } from 'react-router-dom';
import { cx } from './cx';

/**
 * Inline link to a route.
 * @param {string} to
 * @param {string} [className] Outer layout only.
 */
export function TextLink({ to, className, children }) {
  return (
    <Link
      to={to}
      className={cx(
        'font-display text-system underline underline-offset-4 hover:decoration-2 active:opacity-70',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
        className,
      )}
    >
      {children}
    </Link>
  );
}
