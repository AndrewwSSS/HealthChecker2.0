import { cx } from './cx';

const tones = {
  system: 'border-system/55 inset-shadow-glow',
  danger: 'border-danger/60 inset-shadow-glow-danger',
};

/**
 * Centered label at the top of a window: NOTIFICATION, WARNING, STATUS.
 * @param {'alert'|'none'} [icon] Shows a circled "!" before the text.
 * @param {'system'|'danger'} [tone]
 * @param {string} [id] Lets a window use the tag as its accessible name.
 */
export function WindowTag({ icon = 'alert', tone = 'system', id, children }) {
  return (
    <div className="mb-5 flex justify-center">
      <span
        id={id}
        className={cx(
          'inline-flex items-center gap-2.5 border px-4.5 py-1 font-display text-sm font-semibold uppercase tracking-tag text-frost',
          tones[tone],
        )}
      >
        {icon === 'alert' && (
          <span
            aria-hidden="true"
            className="grid size-5 place-items-center rounded-full border border-current text-xs tracking-normal"
          >
            !
          </span>
        )}
        {children}
      </span>
    </div>
  );
}
