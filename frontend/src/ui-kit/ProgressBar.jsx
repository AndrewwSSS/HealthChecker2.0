import { useId } from 'react';
import { cx } from './cx';
import { Icon } from './Icon';

const fills = {
  system: 'from-system-deep to-system shadow-bar-system',
  gold: 'from-gold/70 to-gold shadow-bar-gold',
  danger: 'from-danger/70 to-danger shadow-bar-danger',
};

/**
 * Thin glowing progress bar with a label row above it.
 * @param {number} value From 0 to 1 (values outside are clamped).
 * @param {string} label Shown on the left and used as the accessible name.
 * @param {string} [valueText] Shown on the right, e.g. "62%". Defaults to the percent.
 * @param {'system'|'gold'|'danger'} [tone]
 * @param {string} [icon] Name of an Icon, shown in a frame before the bar.
 * @param {string} [className] Outer layout only.
 */
export function ProgressBar({ value, label, valueText, tone = 'system', icon, className }) {
  const id = useId();
  const v = Math.min(1, Math.max(0, Number(value) || 0));
  const percent = Math.round(v * 100);
  const shown = valueText ?? `${percent}%`;

  const bar = (
    <div className={cx('grid gap-1', icon ? 'min-w-0 flex-1' : className)}>
      <div className="flex justify-between gap-3 text-sm">
        <span id={id} className="text-frost">{label}</span>
        <span className="text-mist tabular-nums">{shown}</span>
      </div>
      <div
        role="progressbar"
        aria-labelledby={id}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={shown}
        className="relative h-1.5 overflow-hidden bg-void/70 ring-1 ring-system/16 ring-inset"
      >
        <span
          className={cx('absolute inset-0 origin-left bg-linear-to-r motion-safe:animate-bar-fill', fills[tone])}
          style={{ transform: `scaleX(${v})` }}
        />
      </div>
    </div>
  );

  if (!icon) return bar;
  return (
    <div className={cx('flex items-center gap-3', className)}>
      <Icon name={icon} framed />
      {bar}
    </div>
  );
}
