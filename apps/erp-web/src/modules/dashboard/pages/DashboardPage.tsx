import { getGetDashboardQueryKey, useGetDashboard } from '@erp/api-client';
import { CardGrid, PageContainer, PageState } from '@erp/ui';
import { keepPreviousData } from '@tanstack/react-query';
import { Segmented } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useUnitKey } from '@/common/master-data/master-data';
import { selectCurrentUnit, useAuthStore } from '@/common/store/auth-store';
import {
  KpiGrid,
  OutOfStockCard,
  PendingCard,
  SalesChartCard,
  StockByCategoryCard,
} from '../components/DashboardCards';
import {
  DEFAULT_CHART,
  DEFAULT_RANGE,
  RANGES,
  type ChartRange,
  type DashboardRange,
} from '../constants';

const LONG_DATE = 'dddd, D MMMM YYYY';

function greetingKey(hour: number) {
  if (hour < 12) return 'dashboard.greetingMorning';
  if (hour < 17) return 'dashboard.greetingAfternoon';
  return 'dashboard.greetingEvening';
}

export function DashboardPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const unit = useAuthStore(selectCurrentUnit);
  const [range, setRange] = useState<DashboardRange>(DEFAULT_RANGE);
  const [chart, setChart] = useState<ChartRange>(DEFAULT_CHART);
  const params = { range, chart };
  const { data, isPending } = useGetDashboard(params, {
    query: {
      queryKey: useUnitKey(getGetDashboardQueryKey(params)),
      placeholderData: keepPreviousData,
    },
  });
  const now = dayjs();
  const showChart = !!data && (data.sales !== null || data.chart.some((p) => p.purchases !== null));

  return (
    <PageState loading={isPending || !data}>
      <PageContainer
        title={t(greetingKey(now.hour()), { name: user?.fullName.split(' ')[0] ?? '' })}
        subTitle={t('dashboard.context', { unit: unit?.name ?? '—', date: now.format(LONG_DATE) })}
        extra={
          <Segmented<DashboardRange>
            aria-label={t('dashboard.range')}
            value={range}
            onChange={setRange}
            options={RANGES.map((value) => ({ value, label: t(`dashboard.${value}`) }))}
          />
        }
      >
        {data && (
          <>
            <KpiGrid data={data} />
            <CardGrid columns="2-1">
              {showChart && (
                <SalesChartCard points={data.chart} range={chart} onRangeChange={setChart} />
              )}
              {data.stockByCategory && <StockByCategoryCard rows={data.stockByCategory} />}
            </CardGrid>
            <CardGrid columns="2-1">
              <PendingCard rows={data.pending} total={data.pendingCount} />
              {data.outOfStock && (
                <OutOfStockCard rows={data.outOfStock} total={data.outOfStockCount ?? 0} />
              )}
            </CardGrid>
          </>
        )}
      </PageContainer>
    </PageState>
  );
}
