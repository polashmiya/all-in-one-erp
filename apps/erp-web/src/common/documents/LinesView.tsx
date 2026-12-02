import { DataTable, DetailSection, formatNumber, TitleCell } from '@erp/ui';
import type { TableColumnsType } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LINES_VIEW, QUANTITY_DECIMALS_SHOWN } from './documents';
import { useTableKey } from './line-fields';
import { LineTotals, type LineTotal } from './LineTotals';
import './documents.css';

interface ViewLine {
  id: number;
  itemCode: string;
  itemName: string;
  uomName: string;
  quantity: number;
}

export function LinesView<T extends ViewLine>({
  rows,
  columns,
  totals,
  details,
  quantityTitle,
}: {
  rows: T[];
  columns: TableColumnsType<T>;
  totals: LineTotal[];
  details?: (line: T) => ReactNode;
  quantityTitle?: string;
}) {
  const { t } = useTranslation();
  const settingsKey = useTableKey(LINES_VIEW);

  const allColumns: TableColumnsType<T> = [
    {
      key: 'item',
      title: t('document.lines.item'),
      render: (_, line) => <TitleCell title={line.itemName} subtitle={line.itemCode} />,
    },
    { key: 'uom', title: t('document.lines.uom'), render: (_, line) => line.uomName },
    {
      key: 'quantity',
      title: quantityTitle ?? t('document.lines.quantity'),
      align: 'end',
      render: (_, line) => formatNumber(line.quantity, QUANTITY_DECIMALS_SHOWN),
    },
    ...columns,
  ];

  return (
    <DetailSection
      title={t('document.lines.title')}
      description={t('document.itemCount', { count: rows.length })}
    >
      <div className="erp-lines">
        <DataTable<T>
          settingsKey={settingsKey}
          rowKey="id"
          dataSource={rows}
          columns={allColumns}
          expandable={
            details && {
              expandedRowRender: (line) => (
                <div className="erp-lines__details">{details(line)}</div>
              ),
              expandedRowKeys: rows.map((line) => line.id),
              showExpandColumn: false,
            }
          }
        />
        <div className="erp-lines__footer">
          <span />
          <LineTotals items={totals} />
        </div>
      </div>
    </DetailSection>
  );
}
