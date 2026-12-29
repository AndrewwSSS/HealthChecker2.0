import { cx } from './cx';

/**
 * A section that is closed until the user opens it, for content most people rarely need.
 * Built on the native <details>, so the keyboard and "Find in page" work.
 * @param {string} label E.g. "More measurements (8)".
 * @param {string} [className] Outer layout only.
 */
export function Disclosure({ label, className, children }) {
  return (
    <details className={cx('group/disclosure border-t border-system/16', className)}>
      <summary
        className={cx(
          'flex min-h-11 cursor-pointer list-none items-center gap-2.5 font-display text-sm text-mist',
          'hover:text-frost active:opacity-70 [&::-webkit-details-marker]:hidden',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
        )}
      >
        <svg
          viewBox="0 0 12 12"
          aria-hidden="true"
          className="size-3 text-system group-open/disclosure:rotate-90 motion-safe:transition-transform motion-safe:duration-200"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M4 2l4 4-4 4" />
        </svg>
        {label}
      </summary>
      <div className="pt-2">{children}</div>
    </details>
  );
}
