import { cx } from './cx';

const tones = {
  default: 'border-system/16 text-mist',
  system: 'border-system/55 text-system',
  gold: 'border-gold/50 text-gold',
  danger: 'border-danger/60 text-danger',
};

/**
 * Small framed label, e.g. "420 kcal".
 * @param {'default'|'system'|'gold'|'danger'} [tone]
 * @param {string} [className] Outer layout only.
 */
export function Chip({ tone = 'default', className, children }) {
  return (
    <span className={cx('inline-block border px-2.5 py-px font-display text-xs whitespace-nowrap', tones[tone], className)}>
      {children}
    </span>
  );
}
