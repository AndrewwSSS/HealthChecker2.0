import { useId } from 'react';
import { cx } from './cx';
import { Icon } from './Icon';
import { WindowTag } from './WindowTag';

// Glow, brackets and the opening animation mean "the System is speaking", so quiet windows have none.
const glowing = 'window-brackets backdrop-blur-sm motion-safe:animate-window-open';

const variants = {
  default: 'border border-system/16 bg-glass/60',
  main: cx(glowing, 'bg-linear-to-b from-glass-raised/85 to-glass/80 shadow-glow brackets-system'),
  float: cx(glowing, 'bg-linear-to-b from-glass-raised/85 to-glass/80 shadow-glow-lg brackets-system'),
  danger: cx(glowing, 'bg-linear-to-b from-danger-deep/85 to-void/80 shadow-glow-danger brackets-danger'),
};

/**
 * Panel that groups content. Quiet by default; the other variants glow and have corner brackets.
 * @param {'default'|'main'|'float'|'danger'} [variant] main = the one most important window of a page,
 *   float = notifications and dialogs, danger = warnings.
 * @param {string} [tag] Label at the top (NOTIFICATION, WARNING).
 * @param {'alert'|'none'} [tagIcon]
 * @param {string} [title]
 * @param {string} [icon] Name of an Icon, shown in a frame before the title.
 * @param {string} [description] Short line under the title.
 * @param {1|2|3} [headingLevel] Heading level of the title (1 on a page with one window).
 * @param {boolean} [centered] Center the title and description (notification style).
 * @param {React.ReactNode} [action] Shown next to the title, e.g. a "View all" link.
 * @param {React.ReactNode} [footer] Small grey text under the content, e.g. "New player? Create an account".
 * @param {string} [className] Outer layout only.
 */
export function Window({
  variant = 'default',
  tag,
  tagIcon = 'alert',
  title,
  icon,
  description,
  headingLevel = 2,
  centered = false,
  action,
  footer,
  className,
  children,
}) {
  const id = useId();
  const tagId = `${id}-tag`;
  const titleId = `${id}-title`;
  const Heading = `h${headingLevel}`;

  return (
    <section
      aria-labelledby={title ? titleId : tag ? tagId : undefined}
      className={cx(
        'relative px-6 pt-5.5 pb-6 max-sm:px-4',
        variants[variant],
        className,
      )}
    >
      {tag && (
        <WindowTag id={tagId} icon={tagIcon} tone={variant === 'danger' ? 'danger' : 'system'}>
          {tag}
        </WindowTag>
      )}

      {(title || description || action) && (
        <div className={cx('mb-4', !centered && 'flex justify-between gap-3', !centered && (icon ? 'items-center' : 'items-baseline'))}>
          {icon && <Icon name={icon} framed />}
          <div className={cx(centered && 'text-center', icon && 'min-w-0 flex-1')}>
            {title && (
              <Heading
                id={titleId}
                className={cx(
                  'font-display font-semibold text-frost',
                  centered ? 'text-2xl tracking-display sm:text-3xl' : 'text-xl tracking-tight',
                )}
              >
                {title}
              </Heading>
            )}
            {description && <p className="mt-1 text-mist">{description}</p>}
          </div>
          {action}
        </div>
      )}

      {children}

      {footer && <div className="mt-5 text-center text-sm text-mist">{footer}</div>}
    </section>
  );
}
