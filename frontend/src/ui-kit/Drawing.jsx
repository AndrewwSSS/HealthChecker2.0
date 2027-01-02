import { useId } from 'react';
import { cx } from './cx';

const line = 'stroke-system';
const detail = 'fill-none stroke-system/55';

function Scale({ fill, text }) {
  return (
    <>
      <path d="M52 30H148L166 98H34Z" fill={fill} className={line} />
      <path d="M34 98H166V107H34Z" className={cx('fill-system-deep/35', line)} />
      <path d="M62 72L58 90M138 72L142 90M82 74L81 90M118 74L119 90" className={detail} />
      <path d="M70 38H130L133 64H67Z" className={cx('fill-void', line)} strokeWidth="1.5" />
      <text x="100" y="57" textAnchor="middle" fontSize="16" className="fill-gold font-display font-semibold">{text}</text>
    </>
  );
}

function Gauge({ fill, text, share }) {
  return (
    <>
      <circle cx="100" cy="60" r="44" fill={fill} className="stroke-system/35" strokeWidth="8" />
      <circle
        cx="100"
        cy="60"
        r="44"
        pathLength="1"
        strokeDasharray={`${share} 1`}
        transform="rotate(-90 100 60)"
        className="fill-none stroke-gold motion-safe:transition-[stroke-dasharray] motion-safe:duration-500 motion-safe:ease-out-expo"
        strokeWidth="8"
      />
      <text x="100" y="67" textAnchor="middle" fontSize="20" className="fill-frost font-display font-semibold">{text}</text>
    </>
  );
}

function Shoe({ fill }) {
  return (
    <>
      <path d="M36 84V40C46 50 60 51 70 42L80 32C94 54 114 66 142 70C162 73 170 76 171 84Z" fill={fill} className={line} />
      <path d="M34 84H173C176 92 172 99 164 99H44C37 99 33 93 34 84Z" className={cx('fill-system-deep/35', line)} />
      <path d="M78 50L90 42M88 59L99 50M99 66L109 57" className="stroke-gold" strokeWidth="2.5" />
      <path d="M38 66C64 78 92 80 124 76M6 50H24M2 66H24M10 82H24" className={detail} />
    </>
  );
}

const GLASS = 'M68 12H132L123 108H77Z';
const GLASS_BOTTOM = 108;
const FULL_HEIGHT = 84; // water in a full glass, a little under the rim
const WAVE = 'M60 0C72 -5 84 5 100 0S128 -5 140 0';

function Glass({ fill, share, id }) {
  // An empty glass keeps the whole wave under the bottom.
  const surface = share > 0 ? GLASS_BOTTOM - share * FULL_HEIGHT : GLASS_BOTTOM + 8;
  return (
    <>
      <clipPath id={`${id}-glass`}><path d={GLASS} /></clipPath>
      <path d={GLASS} fill={fill} fillOpacity="0.5" />
      <g clipPath={`url(#${id}-glass)`}>
        <g
          style={{ transform: `translateY(${surface}px)` }}
          className="motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out-expo"
        >
          <path d={`${WAVE}V120H60Z`} className="fill-system/35" />
          <path d={WAVE} className="fill-none stroke-gold" strokeWidth="2.5" />
        </g>
      </g>
      <path d={GLASS} className={cx('fill-none', line)} />
      <path d="M78 22L81 44" className="stroke-frost/60" />
    </>
  );
}

const drawings = { scale: Scale, gauge: Gauge, shoe: Shoe, glass: Glass };

/**
 * A picture in the System style that can show a value. It is decoration, so the same value must also
 * be in text or in a field next to it.
 * @param {'scale'|'gauge'|'shoe'|'glass'} name
 * @param {string} [text] Short text inside the scale or the gauge, e.g. "72.4".
 * @param {number} [share] 0-1: how much of the gauge or the glass is filled.
 * @param {string} [className] Outer layout only, e.g. the height.
 */
export function Drawing({ name, text, share = 0, className }) {
  const id = useId();
  const Shape = drawings[name];
  return (
    <svg viewBox="0 0 200 120" aria-hidden="true" strokeWidth="2" className={cx('block w-full', className)}>
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1" className="text-system">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.4" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.1" />
        </linearGradient>
      </defs>
      <Shape id={id} fill={`url(#${id}-fill)`} text={text} share={Math.min(Math.max(share, 0), 1)} />
    </svg>
  );
}
