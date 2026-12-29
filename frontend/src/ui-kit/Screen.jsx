import { cx } from './cx';

/**
 * Full-height dark page background with a faint grid and one glow at the top.
 * @param {boolean} [centered] Center the content (e.g. a single login window).
 * @param {string} [className] Outer layout only.
 */
export function Screen({ centered = false, className, children }) {
  return (
    <div
      className={cx(
        'relative min-h-screen bg-void bg-system-grid font-body leading-body text-frost antialiased scheme-dark',
        centered && 'grid place-items-center px-4 py-10',
        className,
      )}
    >
      {children}
    </div>
  );
}
