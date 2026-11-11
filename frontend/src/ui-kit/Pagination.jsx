import { Button } from './Button';
import { cx } from './cx';

/**
 * Previous / Next buttons with "Page 2 of 5" between them. Hidden when there is only one page.
 * @param {number} page Current page, starting at 1.
 * @param {number} pageCount
 * @param {(page: number) => void} onChange
 * @param {string} [label] What is paged, for screen readers, e.g. "Products pages".
 * @param {string} [className] Outer layout only.
 */
export function Pagination({ page, pageCount, onChange, label = 'Pages', className }) {
  if (pageCount <= 1) return null;

  return (
    <nav aria-label={label} className={cx('flex items-center justify-center gap-3', className)}>
      <Button size="sm" variant="ghost" onClick={() => onChange(page - 1)} disabled={page <= 1}>
        Previous
      </Button>
      <span aria-live="polite" className="font-display text-sm text-mist tabular-nums">
        Page {page} of {pageCount}
      </span>
      <Button size="sm" variant="ghost" onClick={() => onChange(page + 1)} disabled={page >= pageCount}>
        Next
      </Button>
    </nav>
  );
}
