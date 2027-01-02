import { useId } from 'react';
import { cx } from './cx';
import { FIGURE, LEFT_PLACES, RIGHT_PLACES } from './bodyFigure';

const WIDTH = 400;
const HEIGHT = 560;
const FIGURE_TOP = 28;

// The columns get their height from the drawing, so the lines meet the fields at every size.
const SIDES = [
  { name: 'left', places: LEFT_PLACES, direction: -1, columnHeight: (HEIGHT * 3) / 4, className: 'col-start-1 h-3/4' },
  { name: 'right', places: RIGHT_PLACES, direction: 1, columnHeight: HEIGHT, className: 'col-start-3 h-full' },
];

// Distances from the middle of the drawing. A narrow space shows only its middle 190 units (see w-40/19 below).
// inputOffset: from the middle of a field with a label and a hint to the middle of its input.
const LAYOUTS = [
  { name: 'narrow', bend: 87, edge: 95, inputOffset: 6, className: '@xl:hidden' },
  { name: 'wide', bend: 135, edge: 200, inputOffset: 4, className: 'hidden @xl:block' },
];

function Leader({ spot, index, count, side, layout }) {
  const { direction, columnHeight } = side;
  const x = WIDTH / 2 + spot.cx + direction * spot.rx;
  const y = FIGURE_TOP + spot.cy;
  const fieldY = (columnHeight * (index + 0.5)) / count + layout.inputOffset;
  return (
    <>
      <path
        d={`M${x} ${y}L${WIDTH / 2 + direction * layout.bend} ${fieldY}H${WIDTH / 2 + direction * layout.edge}`}
        className="fill-none stroke-gold/60"
        strokeWidth="1.5"
      />
      <circle cx={x} cy={y} r="3.5" className="fill-gold" />
    </>
  );
}

/**
 * A body figure with a line from each measured place to its field. In a narrow space the figure and the
 * fields are smaller, so use it for short values. The figure is decoration: the fields need their own labels.
 * @param {{place: 'neck'|'chest'|'waist'|'biceps'|'hips'|'thigh'|'calf', field: React.ReactNode}[]} items
 *   field is a TextField with a label and a hint ('' when there is none). The order comes from the body, top to bottom.
 * @param {string} [className] Outer layout only.
 */
export function BodyMap({ items, className }) {
  const id = useId();
  const fields = new Map(items.map((i) => [i.place, i.field]));
  const sides = SIDES.map((side) => ({ ...side, spots: side.places.filter((p) => fields.has(p.place)) }));

  return (
    <div className={cx('@container', className)}>
      <div className="mx-auto grid max-w-md grid-cols-[27%_1fr_27%] items-start @xl:max-w-none @xl:grid-cols-[1fr_25rem_1fr]">
        <div className="col-start-2 row-start-1 overflow-hidden">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            aria-hidden="true"
            className="relative left-1/2 block w-40/19 -translate-x-1/2 @xl:w-full"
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

            <ellipse cx={WIDTH / 2} cy="528" rx="92" ry="14" className="fill-system/8 stroke-system/55" />
            <ellipse cx={WIDTH / 2} cy="528" rx="66" ry="9" className="fill-none stroke-system/35" />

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

            {LAYOUTS.map((layout) => (
              <g key={layout.name} className={layout.className}>
                {sides.map((side) => side.spots.map((spot, i) => (
                  <Leader key={spot.place} spot={spot} index={i} count={side.spots.length} side={side} layout={layout} />
                )))}
              </g>
            ))}
          </svg>
        </div>

        {sides.map((s) => (
          <div key={s.name} className={cx('row-start-1 flex flex-col justify-around whitespace-nowrap', s.className)}>
            {/* grid-cols-1: a label wider than the column must not stretch its input. */}
            {s.spots.map(({ place }) => <div key={place} className="*:grid-cols-1">{fields.get(place)}</div>)}
          </div>
        ))}
      </div>
    </div>
  );
}
