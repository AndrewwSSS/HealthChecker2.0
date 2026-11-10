import { cx } from './cx';

/**
 * Loading indicator. Screen readers hear `label`.
 * @param {string} [label]
 * @param {string} [className] Outer layout only.
 */
export function Spinner({ label = 'Loading', className }) {
  return (
    <span role="status" className={cx('inline-flex items-center gap-3', className)}>
      <span
        aria-hidden="true"
        className="size-8 rounded-full border-2 border-system/25 border-t-system motion-safe:animate-spin"
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}
