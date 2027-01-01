import { cx } from './cx';

// SVG paths in a 24 x 24 box.
const paths = {
  // Metric categories
  body: 'M12 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM5 10.5h14M9 10.5V21M15 10.5V21M9 15.5h6',
  activity: 'M2.5 12h4.5l2.5-6 4.5 12 2.5-6h5',
  nutrition: 'M7 11v9M4 4v4a3 3 0 0 0 6 0V4M7 4v7M17 20v-7h-3c0-5 1-8 3-9z',
  // Measurements
  scale: 'M4 4h16v16H4zM7.5 11a4.5 4.5 0 0 1 9 0zM12 11l1.6-2.6',
  shoe: 'M3 7v8c5 1 9 1 18 0-.5-2.5-5-2-9-8l-3 2C7 10 5 9 3 7zM3 18.5h18M12.8 11l2-1.6M15 13l1.5-1.7',
  glass: 'M6 4h12l-1.5 16h-9zM6.7 11c2-1.5 3.3 1.5 5.3 0s3.3-1.5 5.3 0',
  // Nutrients
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 1.8-4 1-8z',
  egg: 'M12 3c4 0 7 6 7 11a7 7 0 0 1-14 0c0-5 3-11 7-11zM12 11a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  drop: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9 14.5a3 3 0 0 0 2.5 2.5',
  wheat: 'M12 21V8M12 8c-2-1-2-4 0-5 2 1 2 4 0 5zM12 13c-3 0-5-2-5-4 3 0 5 2 5 4zM12 13c3 0 5-2 5-4-3 0-5 2-5 4zM12 18c-3 0-5-2-5-4 3 0 5 2 5 4zM12 18c3 0 5-2 5-4-3 0-5 2-5 4z',
  // Meals
  sunrise: 'M3 18h18M6.5 18a5.5 5.5 0 0 1 11 0M12 4v4M4.5 9.5l2 2M19.5 9.5l-2 2',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.5 5.5L7 7M17 17l1.5 1.5M18.5 5.5L17 7M7 17l-1.5 1.5',
  moon: 'M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z',
  apple: 'M12 8c-2-2-7-1.5-7 4 0 5 3 9 5 9 1 0 1-.6 2-.6s1 .6 2 .6c2 0 5-4 5-9 0-5.5-5-6-7-4zM12 8c0-3 1.5-5 4-5',
  // Trainings
  dumbbell: 'M3 10v4M7 7v10M17 7v10M21 10v4M7 12h10',
  running: 'M15.5 2.5a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zM6 10.5l4-3 4 1.5-3 5 4 2.5V21M11 14l-2 3.5H4.5M14 9l2 3h3.5',
  walking: 'M12.5 2.5a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zM12.5 8.5l-1 6 3.5 2.5 1 4M11.5 14.5l-3 6.5M12.5 8.5L9 10l-1 3.5M12.5 8.5l2 3 3 1',
  bike: 'M5.5 13a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM18.5 13a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5.5 16.5L9 9.5h6.5l3 7M9 9.5l3 7H5.5M12 16.5l3.5-7L14.5 6H17M7.5 7h3',
  swimming: 'M17.5 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM4 12.5L11.5 7l4 5M3 16c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M3 20c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0',
  yoga: 'M12 2.5A1.75 1.75 0 1 0 12 6a1.75 1.75 0 0 0 0-3.5zM12 8.5V15M12 9l-4.5 3L4 15M12 9l4.5 3 3.5 3M12 15l-7 3c2 2.5 5 2.5 7 1 2 1.5 5 1.5 7-1z',
};

/**
 * Small line icon in the color of the text around it. Hidden from screen readers, so it needs text next to it.
 * @param {keyof typeof paths} name
 * @param {boolean} [framed] In a square frame, always in the system color, e.g. at the start of a list row.
 * @param {string} [className] Outer layout only.
 */
export function Icon({ name, framed = false, className }) {
  const icon = (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cx('size-5 flex-none', !framed && className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="square"
    >
      <path d={paths[name]} />
    </svg>
  );
  if (!framed) return icon;
  return (
    <span className={cx('grid size-10 flex-none place-items-center border border-system/35 bg-system/8 text-system', className)}>
      {icon}
    </span>
  );
}
