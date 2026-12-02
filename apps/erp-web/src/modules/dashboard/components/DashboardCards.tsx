import {
  ClockCircleOutlined,
  InboxOutlined,
  RiseOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import type {
  DashboardCategory,
  DashboardKpi,
  DashboardPending,
  DashboardPoint,
  DashboardStockOut,
  DashboardSummary,
} from '@erp/api-client';
import {
  BarLineChart,
  BarList,
  ChartLegend,
  DotValue,
  EmptyState,
  formatDate,
  formatMoney,
  formatMoneyCompact,
  formatNumber,
  SectionCard,
  StatGrid,
  TitleCell,
  type StatGridItem,
} from '@erp/ui';
import { Segmented, Table, type TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { documentLink } from '@/modules/document-registry';
import { STOCK_BALANCE_PATH } from '@/modules/inventory/reports/stock-balance/constants';
import { itemPaths } from '@/modules/system-setup/item-management/item-profile/constants';
import { CHART_RANGES, type ChartRange } from '../constants';

const CHART_HEIGHT = 250;
const MONTH_LABEL = 'MMM';
const WEEK_LABEL = 'D MMM';

function change(kpi: DashboardKpi) {
  if (!kpi.previous) return undefined;
  const percent = ((kpi.value - kpi.previous) / kpi.previous) * 100;
  return {
    text: `${percent >= 0 ? '+' : '−'}${formatNumber(Math.abs(percent), 1)}%`,
    tone: percent >= 0 ? ('success' as const) : ('danger' as const),
  };
}

export function KpiGrid({ data }: { data: DashboardSummary }) {
  const { t } = useTranslation();
  const items: StatGridItem[] = [];

  if (data.sales) {
    items.push({
      key: 'sales',
      icon: <RiseOutlined />,
      label: t('dashboard.sales'),
      value: formatMoneyCompact(data.sales.value),
      caption: data.sales.previous ? t('dashboard.vsPrevious') : undefined,
      delta: change(data.sales),
      trend: data.sales.trend,
    });
  }
  if (data.collections) {
    items.push({
      key: 'collections',
      icon: <WalletOutlined />,
      tint: 'green',
      label: t('dashboard.collections'),
      value: formatMoneyCompact(data.collections.value),
      caption: data.collections.previous ? t('dashboard.vsPrevious') : undefined,
      delta: change(data.collections),
      trend: data.collections.trend,
    });
  }
  if (data.customerDue) {
    items.push({
      key: 'due',
      icon: <ClockCircleOutlined />,
      tint: 'amber',
      label: t('dashboard.customerDue'),
      value: formatMoneyCompact(data.customerDue.amount),
      caption: t('dashboard.overdue', { amount: formatMoneyCompact(data.customerDue.overdue) }),
    });
  }
  if (data.stockValue !== null) {
    items.push({
      key: 'stock',
      icon: <InboxOutlined />,
      tint: 'blue',
      label: t('dashboard.stockValue'),
      value: formatMoneyCompact(data.stockValue),
      caption: t('dashboard.atCost'),
    });
  }

  return items.length > 0 ? <StatGrid items={items} /> : null;
}

export function SalesChartCard({
  points,
  range,
  onRangeChange,
}: {
  points: DashboardPoint[];
  range: ChartRange;
  onRangeChange: (range: ChartRange) => void;
}) {
  const { t } = useTranslation();
  const label = range === '30d' ? WEEK_LABEL : MONTH_LABEL;

  return (
    <SectionCard
      title={t('dashboard.salesVsPurchases')}
      subtitle={t(`dashboard.period${range}`)}
      extra={
        <>
          <ChartLegend lineName={t('dashboard.sales')} barName={t('dashboard.purchases')} />
          <Segmented<ChartRange>
            size="small"
            value={range}
            onChange={onRangeChange}
            options={CHART_RANGES.map((value) => ({ value, label: t(`dashboard.range${value}`) }))}
          />
        </>
      }
    >
      <BarLineChart
        data={points.map((p) => ({
          label: dayjs(p.start).format(label),
          line: p.sales ?? 0,
          bar: p.purchases ?? 0,
        }))}
        lineName={t('dashboard.sales')}
        barName={t('dashboard.purchases')}
        format={formatMoneyCompact}
        height={CHART_HEIGHT}
      />
    </SectionCard>
  );
}

export function StockByCategoryCard({ rows }: { rows: DashboardCategory[] }) {
  const { t } = useTranslation();
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const max = Math.max(...rows.map((r) => r.value), 1);

  return (
    <SectionCard title={t('dashboard.stockByCategory')} subtitle={t('dashboard.topCategories')}>
      {rows.length === 0 ? (
        <EmptyState title={t('dashboard.noStock')} />
      ) : (
        <BarList
          items={rows.map((row) => ({
            key: row.category,
            label: row.category,
            value: `${formatMoneyCompact(row.value)} · ${Math.round((row.value / total) * 100)}%`,
            percent: (row.value / max) * 100,
          }))}
        />
      )}
    </SectionCard>
  );
}

export function OutOfStockCard({ rows, total }: { rows: DashboardStockOut[]; total: number }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const columns: TableColumnsType<DashboardStockOut> = [
    {
      key: 'item',
      title: t('dashboard.colItem'),
      render: (_, row) => <TitleCell title={row.name} subtitle={row.code} />,
    },
    {
      key: 'onHand',
      title: t('dashboard.colOnHand'),
      align: 'end',
      render: (_, row) => <DotValue tone="danger">{formatNumber(row.onHand)}</DotValue>,
    },
  ];

  return (
    <SectionCard
      title={t('dashboard.outOfStock')}
      subtitle={t('dashboard.outOfStockCount', { count: total })}
      padding="none"
      actions={[
        { key: 'all', label: t('dashboard.viewAll'), to: `${STOCK_BALANCE_PATH}?view=outOfStock` },
      ]}
    >
      <Table<DashboardStockOut>
        className="erp-table"
        rowKey="id"
        size="middle"
        columns={columns}
        dataSource={rows}
        pagination={false}
        rowClassName="is-clickable"
        onRow={(row) => ({ onClick: () => void navigate(itemPaths.view(row.id)) })}
        locale={{ emptyText: <EmptyState title={t('dashboard.noOutOfStock')} /> }}
        scroll={{ x: 'max-content' }}
      />
    </SectionCard>
  );
}

export function PendingCard({ rows, total }: { rows: DashboardPending[]; total: number }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const columns: TableColumnsType<DashboardPending> = [
    {
      key: 'document',
      title: t('dashboard.colDocument'),
      render: (_, row) => {
        const link = documentLink(row.feature);
        return (
          <TitleCell
            title={row.code}
            subtitle={[link ? t(link.label) : row.feature, row.party].filter(Boolean).join(' · ')}
          />
        );
      },
    },
    {
      key: 'requested',
      title: t('dashboard.colRequested'),
      render: (_, row) => (
        <TitleCell title={row.requestedBy ?? '—'} subtitle={formatDate(row.createdAt)} />
      ),
    },
    {
      key: 'amount',
      title: t('dashboard.colAmount'),
      align: 'end',
      render: (_, row) => formatMoney(row.amount),
    },
  ];

  return (
    <SectionCard
      title={t('dashboard.waiting')}
      subtitle={t('dashboard.waitingCount', { count: total })}
      padding="none"
    >
      <Table<DashboardPending>
        className="erp-table"
        rowKey={(row) => `${row.feature}:${row.id}`}
        size="middle"
        columns={columns}
        dataSource={rows}
        pagination={false}
        rowClassName="is-clickable"
        onRow={(row) => ({
          onClick: () => {
            const link = documentLink(row.feature);
            if (link) void navigate(link.path(row.id));
          },
        })}
        locale={{ emptyText: <EmptyState title={t('dashboard.noWaiting')} /> }}
        scroll={{ x: 'max-content' }}
      />
    </SectionCard>
  );
}
