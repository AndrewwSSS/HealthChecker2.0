import { cx } from './cx';

const tones = {
  danger: 'border-danger/60 bg-danger/14',
  system: 'border-system/55 bg-system/10',
};

/**
 * Message box. `danger` (errors) is announced right away; `system` (e.g. "Goal created.") politely.
 * @param {'danger'|'system'} [tone]
 * @param {string} [className] Outer layout only.
 */
export function Alert({ tone = 'danger', className, children }) {
  return (
    <p
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cx('border px-4 py-2.5 text-sm text-frost', tones[tone], className)}
    >
      {children}
    </p>
  );
}
