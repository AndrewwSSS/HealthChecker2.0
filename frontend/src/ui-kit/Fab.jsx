import { cx } from './cx';

/**
 * Floating "+" button in the bottom-right corner, for a page's main "add" action.
 * @param {string} label Accessible name, e.g. "Add meal".
 * @param {boolean} [floating] false = shown in place (for the preview page).
 * @param {() => void} onClick
 */
export function Fab({ label, onClick, floating = true }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cx(
        'z-40 grid size-14 cursor-pointer place-items-center border border-system',
        'bg-glass-raised bg-linear-to-b from-system/45 to-system-deep/45 font-display text-3xl leading-none text-frost shadow-glow-lg',
        'motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-spring',
        'hover:-translate-y-0.5 active:scale-95',
        'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-gold',
        floating && 'fixed right-6 bottom-6',
      )}
    >
      <span aria-hidden="true">+</span>
    </button>
  );
}
