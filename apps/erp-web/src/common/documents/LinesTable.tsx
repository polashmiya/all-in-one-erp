import { DeleteOutlined } from '@ant-design/icons';
import {
  DataTable,
  formatNumber,
  RowActions,
  rowActionsWidth,
  SERIAL_COLUMN_KEY,
  SERIAL_COLUMN_WIDTH,
  type DataTableProps,
  type RowAction,
} from '@erp/ui';
import { Table } from 'antd';
import type { FormListFieldData } from 'antd/es/form/FormList';
import type { ColumnType } from 'antd/es/table';
import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import './documents.css';

type Row = FormListFieldData;

export function LinesTitle({ title, count }: { title: ReactNode; count: number }) {
  return (
    <span className="erp-lines__title">
      {title}
      <span className="erp-lines__count">{formatNumber(count)}</span>
    </span>
  );
}

export function LinesTable({
  rows,
  columns,
  onRemove,
  canRemove = true,
  add,
  emptyText,
  ...tableProps
}: Omit<DataTableProps<Row>, 'columns' | 'dataSource' | 'rowKey' | 'summary' | 'empty'> & {
  rows: Row[];
  columns: ColumnType<Row>[];
  onRemove?: (index: number) => void;
  canRemove?: boolean;
  add?: ReactNode;
  emptyText?: string;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);

  const removeAction = (index: number): RowAction[] =>
    onRemove
      ? [
          {
            key: 'remove',
            label: t('document.lines.remove'),
            icon: <DeleteOutlined />,
            danger: true,
            onClick: () => onRemove(index),
          },
        ]
      : [];

  const all: ColumnType<Row>[] = [
    {
      key: SERIAL_COLUMN_KEY,
      title: t('table.sl'),
      width: SERIAL_COLUMN_WIDTH,
      align: 'center',
      className: 'erp-lines__sl',
      render: (_, row) => formatNumber(row.name + 1),
    },
    ...columns,
    ...(onRemove
      ? [
          {
            key: 'actions',
            title: t('table.actions'),
            align: 'end' as const,
            fixed: 'right' as const,
            width: rowActionsWidth(removeAction(0)),
            render: (_: unknown, row: Row) => (
              <RowActions actions={canRemove ? removeAction(row.name) : []} />
            ),
          },
        ]
      : []),
  ];

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (
      event.key !== 'Enter' ||
      !target.closest('.ant-table-tbody') ||
      target.closest('.ant-select, textarea, button')
    )
      return;
    event.preventDefault();
    ref.current
      ?.querySelector<HTMLElement>('.erp-lines__add input, .erp-lines__add button')
      ?.focus();
  };

  return (
    <div className={`erp-lines__table${add ? ' has-add' : ''}`} ref={ref} onKeyDown={onKeyDown}>
      <DataTable<Row>
        rowKey="key"
        locale={{ emptyText: emptyText ?? t('document.lines.none') }}
        dataSource={rows}
        columns={all}
        summary={
          add
            ? () => (
                <Table.Summary>
                  <Table.Summary.Row className="erp-lines__add">
                    <Table.Summary.Cell index={0} colSpan={all.length}>
                      {add}
                    </Table.Summary.Cell>
                  </Table.Summary.Row>
                </Table.Summary>
              )
            : undefined
        }
        {...tableProps}
      />
    </div>
  );
}
