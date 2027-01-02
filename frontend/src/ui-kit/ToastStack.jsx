import { cx } from './cx';

const tones = {
  success: { box: 'border-success/55 shadow-glow-success', mark: 'border-success text-success', symbol: '✓' },
  system: { box: 'border-system/55 shadow-glow', mark: 'border-system text-system', symbol: '…' },
  danger: { box: 'border-danger/60 shadow-glow-danger', mark: 'border-danger text-danger', symbol: '!' },
};

/**
 * Short pop-up messages in the top right corner, under the top bar, e.g. "Template saved." Only the look:
 * the app's useToast() decides when they come and go.
 * A modal Dialog covers them, so errors about a form belong inside its dialog.
 * @param {{id: number|string, text: string, tone: 'success'|'danger'|'system', leaving?: boolean}[]} toasts
 * @param {(id: number|string) => void} onDismiss
 */
export function ToastStack({ toasts, onDismiss }) {
  return (
    // Always in the page, so screen readers already watch it when a message arrives.
    <div
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-20 z-50 grid gap-2 sm:left-auto sm:w-88 md:top-28"
    >
      {toasts.map((t) => {
        const tone = tones[t.tone] ?? tones.success;
        return (
          <div
            key={t.id}
            role={t.tone === 'danger' ? 'alert' : 'status'}
            className={cx(
              'pointer-events-auto flex items-start gap-3 border bg-glass/95 px-4 py-3 backdrop-blur-sm',
              'motion-safe:transition-[opacity,translate] motion-safe:duration-300 motion-safe:ease-spring',
              'starting:translate-x-4 starting:opacity-0',
              t.leaving && 'translate-x-4 opacity-0',
              tone.box,
            )}
          >
            <span aria-hidden="true" className={cx('mt-0.5 grid size-5 shrink-0 place-items-center border font-display text-xs', tone.mark)}>
              {tone.symbol}
            </span>
            <p className="flex-1 text-sm text-frost">{t.text}</p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss message"
              className="-my-1 -mr-1 grid size-7 shrink-0 cursor-pointer place-items-center text-lg leading-none text-mist hover:text-frost focus-visible:outline-2 focus-visible:outline-gold"
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
