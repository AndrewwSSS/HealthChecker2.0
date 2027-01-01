import { useId } from 'react';
import { cx } from './cx';
import { FIGURE, LEFT_PLACES, RIGHT_PLACES } from './bodyFigure';

// One drawing unit is 1/16 rem, so the lines still meet the fields when the browser's text size changes.
const WIDTH = 400;
const HEIGHT = 560;
const FIGURE_TOP = 28;
const INPUT_OFFSET = 13; // from the middle of a labelled field to the middle of its input
const LINE_BEND = 135;

// Must match the column heights in the classes below (h-100 and h-140).
const SIDES = {
  left: { places: LEFT_PLACES, direction: -1, columnHeight: 400, className: '@3xl:col-start-1 @3xl:h-100' },
  right: { places: RIGHT_PLACES, direction: 1, columnHeight: HEIGHT, className: '@3xl:col-start-3 @3xl:h-140' },
};

function Leader({ spot, index, count, direction, columnHeight }) {
  const x = WIDTH / 2 + spot.cx + direction * spot.rx;
  const y = FIGURE_TOP + spot.cy;
  const fieldY = (columnHeight * (index + 0.5)) / count + INPUT_OFFSET;
  return (
    <>
      <path
        d={`M${x} ${y}L${WIDTH / 2 + direction * LINE_BEND} ${fieldY}H${direction < 0 ? 0 : WIDTH}`}
        className="fill-none stroke-gold/60"
        strokeWidth="1.5"
      />
      <circle cx={x} cy={y} r="3.5" className="fill-gold" />
    </>
  );
}

/**
 * A body figure with a line from each measured place to its field. In a narrow space the figure is
 * above the fields and has no lines. The figure is decoration: the fields need their own labels.
 * @param {{place: 'neck'|'chest'|'waist'|'biceps'|'hips'|'thigh'|'calf', field: React.ReactNode}[]} items
 *   field is one labelled field, e.g. a TextField. The order comes from the body, top to bottom.
 * @param {string} [className] Outer layout only.
 */
export function BodyMap({ items, className }) {
  const id = useId();
  const fields = new Map(items.map((i) => [i.place, i.field]));
  const sides = Object.entries(SIDES).map(([name, side]) => ({
    ...side,
    name,
    spots: side.places.filter((p) => fields.has(p.place)),
  }));

  return (
    <div className={cx('@container', className)}>
      <div className="grid grid-cols-2 items-start gap-x-4 gap-y-6 @3xl:grid-cols-[1fr_25rem_1fr] @3xl:gap-0">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          aria-hidden="true"
          className="col-span-2 mx-auto w-full max-w-72 @3xl:col-span-1 @3xl:col-start-2 @3xl:row-start-1 @3xl:max-w-none"
        >
          <defs>
            <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1" className="text-system">
              <stop offset="0" stopColor="currentColor" stopOpacity="0.42" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0.1" />
            </linearGradient>
            <pattern id={`${id}-scan`} width="6" height="6" patternUnits="userSpaceOnUse">
              <path d="M0 1H6" className="stroke-system/20" />
            </pattern>
          </defs>

          <ellipse cx={WIDTH / 2} cy="528" rx="110" ry="16" className="fill-system/8 stroke-system/55" />
          <ellipse cx={WIDTH / 2} cy="528" rx="78" ry="10" className="fill-none stroke-system/35" />

          <g transform={`translate(${WIDTH / 2} ${FIGURE_TOP})`}>
            {[FIGURE.body, FIGURE.head].map((d) => (
              <g key={d}>
                <path d={d} fill={`url(#${id}-fill)`} />
                <path d={d} fill={`url(#${id}-scan)`} className="stroke-system" strokeWidth="1.6" />
              </g>
            ))}
            <path d={FIGURE.muscles} className="fill-none stroke-system/35" strokeWidth="1.2" />
            {sides.flatMap((s) => s.spots).map(({ place, ...ellipse }) => (
              <ellipse key={place} {...ellipse} className="fill-gold/14 stroke-gold" strokeWidth="2" />
            ))}
          </g>

          <g className="hidden @3xl:block">
            {sides.map((s) => s.spots.map((spot, i) => (
              <Leader
                key={spot.place}
                spot={spot}
                index={i}
                count={s.spots.length}
                direction={s.direction}
                columnHeight={s.columnHeight}
              />
            )))}
          </g>
        </svg>

        {sides.map((s) => (
          <div
            key={s.name}
            className={cx('grid content-start gap-4 @3xl:row-start-1 @3xl:flex @3xl:flex-col @3xl:justify-around @3xl:gap-0', s.className)}
          >
            {s.spots.map(({ place }) => <div key={place}>{fields.get(place)}</div>)}
          </div>
        ))}
      </div>
    </div>
  );
}
