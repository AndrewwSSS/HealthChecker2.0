import { cx } from './cx';

/**
 * Error message that screen readers announce right away.
 * @param {string} [className] Outer layout only.
 */
export function Alert({ className, children }) {
  return (
    <p role="alert" className={cx('border border-danger/60 bg-danger/14 px-4 py-2.5 text-sm text-frost', className)}>
      {children}
    </p>
  );
}
