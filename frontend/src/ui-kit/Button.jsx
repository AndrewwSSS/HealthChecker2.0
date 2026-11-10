import { Link } from 'react-router-dom';
import { cx } from './cx';

const base =
  'inline-flex cursor-pointer items-center justify-center gap-2 border font-display font-semibold tracking-wide ' +
  'motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-spring ' +
  'hover:-translate-y-px active:scale-97 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-gold ' +
  'disabled:pointer-events-none disabled:opacity-50';

const sizes = {
  md: 'min-h-11 px-6 py-2 text-base',
  sm: 'min-h-8 px-3 py-1 text-sm',
};

const variants = {
  primary: 'border-system bg-linear-to-b from-system/35 to-system-deep/35 text-frost hover:from-system/45 hover:shadow-glow',
  ghost: 'border-system/16 bg-transparent text-mist hover:border-system/55 hover:text-frost',
  danger: 'border-danger/60 bg-transparent text-danger hover:bg-danger/14',
};

/**
 * Action button, or a router link when `to` is given.
 * @param {'primary'|'ghost'|'danger'} [variant] danger = destructive actions like Delete.
 * @param {'md'|'sm'} [size] sm = compact, e.g. in the top bar or next to a field.
 * @param {string} [to] Makes it a link to this route.
 * @param {string} [className] Outer layout only (e.g. w-full).
 * Other props go to the <button> (type, disabled, onClick…).
 */
export function Button({ variant = 'primary', size = 'md', to, className, children, type = 'button', ...props }) {
  const classes = cx(base, sizes[size], variants[variant], className);
  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
}
