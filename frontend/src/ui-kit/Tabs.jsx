import { useId, useRef } from 'react';
import { cx } from './cx';

const KEY_STEPS = { ArrowRight: 1, ArrowLeft: -1 };

/**
 * Tabs with one panel: the page renders the selected tab's content as children.
 * Arrow keys move between tabs, Home/End jump to the first/last one.
 * @param {string} label What the tabs switch between (for screen readers).
 * @param {{value: string, label: string}[]} tabs
 * @param {string} value Selected tab.
 * @param {(value: string) => void} onChange
 * @param {string} [className] Outer layout only.
 */
export function Tabs({ label, tabs, value, onChange, className, children }) {
  const id = useId();
  const buttons = useRef({});
  const tabId = (v) => `${id}-tab-${v}`;

  const select = (v) => {
    onChange(v);
    buttons.current[v]?.focus();
  };

  const handleKeyDown = (e) => {
    const index = tabs.findIndex((t) => t.value === value);
    let next;
    if (e.key in KEY_STEPS) next = (index + KEY_STEPS[e.key] + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    else return;
    e.preventDefault();
    select(tabs[next].value);
  };

  return (
    <div className={cx('grid gap-6', className)}>
      <div role="tablist" aria-label={label} onKeyDown={handleKeyDown} className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const selected = t.value === value;
          return (
            <button
              key={t.value}
              ref={(el) => { buttons.current[t.value] = el; }}
              type="button"
              role="tab"
              id={tabId(t.value)}
              aria-selected={selected}
              aria-controls={`${id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(t.value)}
              className={cx(
                'cursor-pointer border px-4 py-1.5 font-display text-sm pointer-coarse:min-h-11',
                'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-gold',
                selected
                  ? 'border-system bg-system/10 text-system'
                  : 'border-system/16 text-mist hover:border-system/55 hover:text-frost active:bg-system/16',
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={tabId(value)}>
        {children}
      </div>
    </div>
  );
}
