import { cx } from './cx';

/**
 * The page's main heading (h1), with an optional short description and actions on the right.
 * @param {string} title
 * @param {string} [description]
 * @param {React.ReactNode} [actions]
 * @param {string} [className] Outer layout only.
 */
export function PageTitle({ title, description, actions, className }) {
  return (
    <header className={cx('flex flex-wrap items-end justify-between gap-4', className)}>
      <div>
        <h1 className="font-display text-3xl font-bold tracking-display text-frost sm:text-4xl">{title}</h1>
        {description && <p className="mt-1 text-mist">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
