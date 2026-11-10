import { cx } from './cx';

const tones = {
  default: 'text-frost',
  muted: 'text-mist',
  system: 'text-system',
  danger: 'text-danger',
  gold: 'text-gold',
};

const sizes = {
  sm: 'text-sm',
  base: 'text-base',
};

/**
 * Plain text in one of the design's colors, so pages never set colors themselves.
 * @param {'default'|'muted'|'system'|'danger'|'gold'} [tone]
 * @param {'sm'|'base'} [size]
 * @param {'p'|'span'} [as]
 * @param {string} [className] Outer layout only (margins, alignment).
 */
export function Text({ tone = 'default', size = 'base', as = 'p', className, children, ...props }) {
  const Tag = as;
  return (
    <Tag className={cx(tones[tone], sizes[size], className)} {...props}>
      {children}
    </Tag>
  );
}
