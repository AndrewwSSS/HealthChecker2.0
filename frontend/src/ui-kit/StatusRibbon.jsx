import { cx } from './cx';

const tones = {
  gold: 'bg-gold text-void shadow-bar-gold',
  danger: 'bg-danger text-frost shadow-bar-danger',
};

/**
 * Diagonal ribbon in the top-right corner of a window, e.g. "Achieved".
 * Place it as a direct child of a Window.
 * @param {'gold'|'danger'} [tone]
 */
export function StatusRibbon({ tone = 'gold', children }) {
  return (
    // The clipping box keeps the ribbon inside the window without hiding the window's corner brackets.
    <span className="pointer-events-none absolute inset-0 overflow-hidden">
      <span
        className={cx(
          'absolute top-5 -right-10 w-40 rotate-35 py-0.5 text-center font-display text-sm font-bold tracking-wider',
          tones[tone],
        )}
      >
        {children}
      </span>
    </span>
  );
}
