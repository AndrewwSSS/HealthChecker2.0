import { cx } from './cx';

/**
 * Full-height dark page background with the grid, glows and scanlines.
 * @param {boolean} [centered] Center the content (e.g. a single login window).
 * @param {string} [className] Outer layout only.
 */
export function Screen({ centered = false, className, children }) {
  return (
    <div
      className={cx(
        'relative min-h-screen bg-void bg-system-grid font-body leading-body text-frost antialiased scheme-dark',
        'after:pointer-events-none after:fixed after:inset-0 after:bg-scanlines',
        centered && 'grid place-items-center px-4 py-10',
        className,
      )}
    >
      {children}
    </div>
  );
}
