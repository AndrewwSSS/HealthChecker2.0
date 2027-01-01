import { ActionMenu, Chip, DataTable, List, ListRow, Select, Text } from '../../ui-kit';
import NutritionChips from './NutritionChips';

const SORT_OPTIONS = [
  { value: 'name', label: 'Name, A to Z' },
  { value: '-name', label: 'Name, Z to A' },
  ...[['calories', 'Calories'], ['proteins', 'Protein'], ['fats', 'Fat'], ['carbohydrates', 'Carbs']].flatMap(([key, label]) => [
    { value: `-${key}`, label: `${label}, highest first` },
    { value: key, label: `${label}, lowest first` },
  ]),
];

const numberColumn = (key, label, tone) => ({
  key,
  label,
  numeric: true,
  sortable: true,
  descendingFirst: true,
  className: 'w-28',
  render: (item) => <Text as="span" tone={tone}>{Math.round(Number(item[key]) || 0)}</Text>,
});

function ItemName({ item }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      {item.name}
      {item.owner_id != null && item.is_public && <Chip tone="system">Public</Chip>}
    </span>
  );
}

/**
 * Products or dishes with their calories and macros: a sortable table on wide screens,
 * and a list with a "Sort by" field on narrow ones.
 * @param {string} label Accessible name, e.g. "Products".
 * @param {object[]} items
 * @param {(item: object) => string} describe Text of the Description column.
 * @param {(item: object) => boolean} canEdit Shows the Edit and Delete menu.
 * @param {(item: object) => void} onEdit
 * @param {(item: object) => void} onDelete
 * @param {string} sort API ordering, e.g. "-calories".
 * @param {(sort: string) => void} onSort
 * @param {boolean} [busy] New items are loading.
 */
export default function NutritionTable({ label, items, describe, canEdit, onEdit, onDelete, sort, onSort, busy }) {
  const menu = (item) => canEdit(item) && (
    <ActionMenu
      label={`More actions for ${item.name}`}
      items={[
        { label: 'Edit', onSelect: () => onEdit(item) },
        { label: 'Delete', tone: 'danger', onSelect: () => onDelete(item) },
      ]}
    />
  );

  const columns = [
    {
      key: 'name',
      label: 'Name',
      sortable: true,
      rowHeader: true,
      className: 'w-[27%]',
      render: (item) => (
        <span className="flex items-center gap-3 font-display font-semibold text-frost">
          {item.photo && <img src={item.photo} alt="" loading="lazy" className="size-10 shrink-0 border border-system/16 object-cover" />}
          <ItemName item={item} />
        </span>
      ),
    },
    {
      key: 'description',
      label: 'Description',
      render: (item) => <span className="line-clamp-1 text-sm text-mist">{describe(item)}</span>,
    },
    numberColumn('calories', 'Kcal', 'system'),
    numberColumn('proteins', 'Protein (g)'),
    numberColumn('fats', 'Fat (g)'),
    numberColumn('carbohydrates', 'Carbs (g)'),
    {
      key: 'actions',
      label: 'Actions',
      hideLabel: true,
      className: 'w-14',
      render: (item) => <span className="flex justify-end">{menu(item)}</span>,
    },
  ];

  return (
    <>
      <div className="hidden lg:block">
        <DataTable label={label} columns={columns} rows={items} sort={sort} onSort={onSort} busy={busy} />
      </div>
      <div className="lg:hidden">
        <Select label="Sort by" options={SORT_OPTIONS} value={sort} onChange={(e) => onSort(e.target.value)} className="mb-3 sm:w-72" />
        <List label={label} className={busy ? 'opacity-50' : undefined}>
          {items.map((item) => {
            const description = describe(item);
            return (
              <ListRow
                key={item.id}
                title={<ItemName item={item} />}
                subtitle={description && <span className="line-clamp-1">{description}</span>}
                photo={item.photo}
                details={
                  <NutritionChips
                    calories={item.calories}
                    proteins={item.proteins}
                    fats={item.fats}
                    carbohydrates={item.carbohydrates}
                  />
                }
                aside={menu(item) || undefined}
              />
            );
          })}
        </List>
      </div>
    </>
  );
}
