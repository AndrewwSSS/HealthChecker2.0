import { cx } from './cx';

/** The sort order after a click on a column: the column's first direction, then the other one. */
function nextSort(column, sort) {
  const ascending = column.key;
  const descending = `-${column.key}`;
  if (sort === ascending) return descending;
  if (sort === descending) return ascending;
  return column.descendingFirst ? descending : ascending;
}

const ariaSort = (column, sort) => {
  if (sort === column.key) return 'ascending';
  if (sort === `-${column.key}`) return 'descending';
  return undefined;
};

function SortIcon({ direction }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className={cx('size-3 shrink-0', !direction && 'opacity-50')} fill="none" stroke="currentColor" strokeWidth="1.5">
      {direction === 'ascending' && <path d="M2 8l4-4 4 4" />}
      {direction === 'descending' && <path d="M2 4l4 4 4-4" />}
      {!direction && <path d="M3 4.5l3-3 3 3M3 7.5l3 3 3-3" />}
    </svg>
  );
}

// A Window's color without the transparency, so rows don't show through the header while scrolling.
const headerBackground = 'bg-[color-mix(in_srgb,var(--color-glass)_60%,var(--color-void))]';

function HeaderCell({ column, sort, onSort }) {
  const direction = ariaSort(column, sort);
  const cellClasses = cx(
    headerBackground,
    'border-b border-system/55 font-display text-sm font-medium lg:sticky lg:top-(--top-bar-height) lg:z-1',
    column.numeric ? 'text-right' : 'text-left',
    column.className,
  );

  if (!column.sortable) {
    return (
      <th scope="col" className={cx(cellClasses, 'px-2 text-mist')}>
        <span className={cx(column.hideLabel && 'sr-only')}>{column.label}</span>
      </th>
    );
  }
  return (
    <th scope="col" aria-sort={direction} className={cx(cellClasses, 'p-0')}>
      <button
        type="button"
        aria-description="Sortable"
        onClick={() => onSort(nextSort(column, sort))}
        className={cx(
          'flex min-h-11 w-full cursor-pointer items-center gap-1.5 px-2 hover:text-frost active:bg-system/16',
          'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold',
          // The icon goes on the left of numbers, so the label ends exactly above them.
          column.numeric && 'flex-row-reverse',
          direction ? 'text-system' : 'text-mist',
        )}
      >
        {column.label}
        <SortIcon direction={direction} />
      </button>
    </th>
  );
}

/**
 * Table with a header that stays visible while scrolling and columns that can sort it.
 * It only shows the order: the page sorts the rows, usually through the API.
 * @param {string} label Accessible name of the table.
 * @param {{key: string, label: string, render: (row: object) => React.ReactNode, sortable?: boolean,
 *   descendingFirst?: boolean, numeric?: boolean, rowHeader?: boolean, hideLabel?: boolean,
 *   className?: string}[]} columns className sets the width.
 * @param {{id: number|string}[]} rows
 * @param {string} [sort] Column key, with "-" in front for descending, e.g. "-calories".
 * @param {(sort: string) => void} [onSort]
 * @param {boolean} [busy] New rows are loading: the current ones are dimmed.
 */
export function DataTable({ label, columns, rows, sort, onSort, busy = false }) {
  return (
    <table aria-label={label} aria-busy={busy} className="w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-0">
      <thead>
        <tr>
          {columns.map((c) => <HeaderCell key={c.key} column={c} sort={sort} onSort={onSort} />)}
        </tr>
      </thead>
      <tbody className={cx(busy && 'opacity-50')}>
        {rows.map((row) => (
          <tr key={row.id} className="group hover:bg-system/5">
            {columns.map((c) => {
              const Cell = c.rowHeader ? 'th' : 'td';
              return (
                <Cell
                  key={c.key}
                  scope={c.rowHeader ? 'row' : undefined}
                  className={cx(
                    'h-12 border-system/16 px-2 py-1.5 font-normal not-group-last:border-b',
                    c.numeric ? 'text-right font-display text-sm tabular-nums' : 'text-left',
                  )}
                >
                  {c.render(row)}
                </Cell>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
