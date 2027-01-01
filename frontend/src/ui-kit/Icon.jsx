import { cx } from './cx';

// SVG paths in a 24 x 24 box.
const paths = {
  body: 'M12 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM5 10.5h14M9 10.5V21M15 10.5V21M9 15.5h6',
  activity: 'M2.5 12h4.5l2.5-6 4.5 12 2.5-6h5',
  nutrition: 'M7 11v9M4 4v4a3 3 0 0 0 6 0V4M7 4v7M17 20v-7h-3c0-5 1-8 3-9z',
};

/**
 * Small line icon in the color of the text around it. Hidden from screen readers, so it needs text next to it.
 * @param {'body'|'activity'|'nutrition'} name
 * @param {string} [className] Outer layout only.
 */
export function Icon({ name, className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cx('size-5 flex-none', className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="square"
    >
      <path d={paths[name]} />
    </svg>
  );
}
