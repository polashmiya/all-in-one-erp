import { Checkbox, Select } from 'antd';
import type { ColumnType } from 'antd/es/table';
import type { HTMLAttributes, Key, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ListSort } from '../../hooks/useListState';
import { CARD_META_COLUMNS, SERIAL_COLUMN_KEY, STATUS_COLUMN_KEYS } from './constants';

export interface CardListProps<T> {
  columns: ColumnType<T>[];
  actions?: ColumnType<T>;
  rows: readonly T[];
  rowKey: (row: T, index: number) => Key;
  onRow?: (row: T, index: number) => HTMLAttributes<HTMLElement>;
  selection?: { selectedKeys: Key[]; onChange: (keys: Key[]) => void };
  sort?: ListSort;
  onSortChange?: (sort: ListSort | undefined) => void;
  empty: ReactNode;
}

function cellOf<T>(column: ColumnType<T>, row: T, index: number): ReactNode {
  const path = column.dataIndex as PropertyKey | PropertyKey[] | undefined;
  const value =
    path === undefined
      ? undefined
      : [path]
          .flat()
          .reduce<unknown>(
            (current, part) => (current as Record<PropertyKey, unknown> | undefined)?.[part],
            row,
          );
  return (column.render ? column.render(value, row, index) : value) as ReactNode;
}

export function CardList<T>({
  columns,
  actions,
  rows,
  rowKey,
  onRow,
  selection,
  sort,
  onSortChange,
  empty,
}: CardListProps<T>) {
  const { t } = useTranslation();
  const selected = selection?.selectedKeys ?? [];
  const [title, ...rest] = columns.filter((c) => c.key !== SERIAL_COLUMN_KEY);
  const status = rest.find((c) => STATUS_COLUMN_KEYS.includes(String(c.key)));
  const amount = rest.find((c) => c !== status && c.align === 'end');
  const meta = rest.filter((c) => c !== status && c !== amount).slice(0, CARD_META_COLUMNS);

  const sortOptions = columns
    .filter((c) => c.sorter && typeof c.title === 'string')
    .flatMap((c) => [
      { value: `${c.key}:asc`, label: t('table.sortAsc', { column: c.title }) },
      { value: `${c.key}:desc`, label: t('table.sortDesc', { column: c.title }) },
    ]);

  const toggle = (key: Key, checked: boolean) =>
    selection?.onChange(checked ? [...selected, key] : selected.filter((k) => k !== key));

  return (
    <div className="erp-cards">
      {onSortChange && sortOptions.length > 0 && (
        <div className="erp-cards__bar">
          <Select<string>
            size="small"
            allowClear
            className="erp-cards__sort"
            popupMatchSelectWidth={false}
            placeholder={t('table.sortBy')}
            aria-label={t('table.sortBy')}
            options={sortOptions}
            value={sort ? `${sort.field}:${sort.order}` : undefined}
            onChange={(value) => {
              const [field, order] = value?.split(':') ?? [];
              onSortChange(field ? { field, order: order as ListSort['order'] } : undefined);
            }}
          />
        </div>
      )}
      {rows.length === 0 ? (
        <div className="erp-cards__empty">{empty}</div>
      ) : (
        <ul className="erp-cards__list">
          {rows.map((row, index) => {
            const key = rowKey(row, index);
            const props = onRow?.(row, index) ?? {};
            const checked = selected.includes(key);
            return (
              <li
                key={key}
                className={`erp-cards__item${props.className ? ` ${props.className}` : ''}${checked ? ' is-selected' : ''}`}
                onClick={props.onClick}
                onAuxClick={props.onAuxClick}
                onMouseEnter={props.onMouseEnter}
              >
                {selection && (
                  <Checkbox
                    className="erp-cards__check"
                    checked={checked}
                    aria-label={t('table.selectRow')}
                    onClick={(event) => event.stopPropagation()}
                    onChange={(event) => toggle(key, event.target.checked)}
                  />
                )}
                <div className="erp-cards__body">
                  <div className="erp-cards__top">
                    <div className="erp-cards__title">{title && cellOf(title, row, index)}</div>
                    {actions && (
                      <div
                        className="erp-cards__actions"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {cellOf(actions, row, index)}
                      </div>
                    )}
                  </div>
                  {(status || amount || meta.length > 0) && (
                    <div className="erp-cards__meta">
                      {status && cellOf(status, row, index)}
                      <span className="erp-cards__info">
                        {meta.map((c) => (
                          <span key={String(c.key)}>{cellOf(c, row, index)}</span>
                        ))}
                      </span>
                      {amount && (
                        <span className="erp-cards__amount">{cellOf(amount, row, index)}</span>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
