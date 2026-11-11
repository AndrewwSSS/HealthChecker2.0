import { buttonClasses } from './buttonClasses';
import { cx } from './cx';

/**
 * A "choose file" button with the chosen file's name next to it.
 * @param {string} label Button text, e.g. "Choose photo".
 * @param {File|null} file The chosen file (the page keeps it in state).
 * @param {string} [className] Outer layout only.
 * Other props go to the <input type="file"> (accept, onChange…).
 */
export function FileField({ label, file, className, ...props }) {
  return (
    <div className={cx('flex flex-wrap items-center gap-3', className)}>
      <label
        className={cx(
          buttonClasses('ghost', 'sm'),
          'has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-gold',
        )}
      >
        {label}
        <input type="file" className="sr-only" {...props} />
      </label>
      <span className="min-w-0 truncate text-sm text-mist">{file ? file.name : 'No file chosen'}</span>
    </div>
  );
}
