import { Link } from 'react-router-dom';
import { buttonClasses } from './buttonClasses';
import { cx } from './cx';

/**
 * Action button, or a router link when `to` is given.
 * @param {'primary'|'ghost'|'danger'} [variant] danger = destructive actions like Delete.
 * @param {'md'|'sm'} [size] sm = compact, e.g. in the top bar or next to a field.
 * @param {string} [to] Makes it a link to this route.
 * @param {string} [className] Outer layout only (e.g. w-full).
 * Other props go to the <button> (type, disabled, onClick…).
 */
export function Button({ variant = 'primary', size = 'md', to, className, children, type = 'button', ...props }) {
  const classes = cx(buttonClasses(variant, size), className);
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
