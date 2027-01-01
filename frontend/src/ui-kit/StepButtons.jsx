import { cx } from './cx';

const buttonClasses =
  'flex flex-1 cursor-pointer items-center justify-center text-system ' +
  'hover:bg-system/14 hover:text-frost active:bg-system/25';

/** Changes a number input by one step, within its min and max, and tells React about it. */
function stepInput(input, direction) {
  const step = Number(input.step) || 1;
  const min = input.min === '' ? -Infinity : Number(input.min);
  const max = input.max === '' ? Infinity : Number(input.max);
  // Rounding removes floating-point noise such as 9.299999999999999.
  const next = Number(((Number(input.value) || 0) + direction * step).toFixed(6));
  input.valueAsNumber = Math.min(max, Math.max(min, next));
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Up and down arrows inside the right edge of a number TextField.
 * Mouse and touch only: the input itself already handles the arrow keys and screen readers.
 * @param {React.RefObject<HTMLInputElement>} inputRef
 * @param {boolean} [disabled]
 */
export function StepButtons({ inputRef, disabled }) {
  const arrow = (direction, path, className) => (
    <button
      type="button"
      tabIndex={-1}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault() /* keeps the focus where it is */}
      onClick={() => stepInput(inputRef.current, direction)}
      className={cx(buttonClasses, className)}
    >
      <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d={path} />
      </svg>
    </button>
  );

  return (
    <div
      aria-hidden="true"
      className={cx('absolute inset-y-px right-px flex w-8 flex-col border-l border-system/16', disabled && 'pointer-events-none opacity-50')}
    >
      {arrow(1, 'M2 8l4-4 4 4')}
      {arrow(-1, 'M2 4l4 4 4-4', 'border-t border-system/16')}
    </div>
  );
}
