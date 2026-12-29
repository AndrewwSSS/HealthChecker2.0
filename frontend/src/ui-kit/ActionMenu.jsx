import { useId, useRef } from 'react';
import { cx } from './cx';

const tones = {
  default: 'text-frost hover:bg-system/10',
  danger: 'text-danger hover:bg-danger/14',
};

/**
 * "⋯" button that opens a list of less-used actions, e.g. "Save as template" and "Delete".
 * A native popover: Escape or a click outside closes it. The items are plain buttons (Tab moves
 * between them), so it has no ARIA menu roles.
 * @param {string} label Accessible name of the button, e.g. "More actions for Breakfast".
 * @param {{label: string, onSelect: () => void, tone?: 'default'|'danger'}[]} items
 * @param {string} [className] Outer layout only.
 */
export function ActionMenu({ label, items, className }) {
  const id = useId();
  const popover = useRef(null);

  // Closing first moves focus back to the "⋯" button, so a dialog opened by the item
  // returns focus there when it closes.
  const select = (item) => {
    popover.current?.hidePopover();
    item.onSelect();
  };

  return (
    <div className={cx('group inline-flex', className)}>
      <button
        type="button"
        popoverTarget={id}
        aria-label={label}
        className={cx(
          'grid size-8 cursor-pointer place-items-center border border-system/16 text-mist pointer-coarse:size-11',
          'hover:border-system/55 hover:text-frost active:bg-system/16 group-has-[:popover-open]:border-system/55 group-has-[:popover-open]:text-frost',
          'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-gold',
        )}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4" fill="currentColor">
          <circle cx="3" cy="8" r="1.5" />
          <circle cx="8" cy="8" r="1.5" />
          <circle cx="13" cy="8" r="1.5" />
        </svg>
      </button>

      <div ref={popover} id={id} popover="auto" className="anchored-menu border border-system/55 bg-glass p-1 text-frost">
        {/* The grid is inside, because a display class on the popover itself would keep it always visible. */}
        <div className="grid">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => select(item)}
              className={cx(
                'min-h-10 cursor-pointer px-4 py-1.5 text-left font-display text-sm pointer-coarse:min-h-11',
                'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold',
                tones[item.tone ?? 'default'],
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
