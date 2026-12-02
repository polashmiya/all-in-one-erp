import dayjs, { type Dayjs } from 'dayjs';
import { useTranslation } from 'react-i18next';
import { create } from 'zustand';

const FIRST_MONTH = 1;
const QUARTER_MONTHS = 3;
const MONTHS_IN_YEAR = 12;

export const useFiscalYearStart = create<{ month: number; setMonth: (month: number) => void }>()(
  (set) => ({ month: FIRST_MONTH, setMonth: (month) => set({ month }) }),
);

export function fiscalYearStart(today: Dayjs, startMonth: number): Dayjs {
  const start = today.month(startMonth - 1).startOf('month');
  return start.isAfter(today) ? start.subtract(1, 'year') : start;
}

export function useDatePresets(today: Dayjs = dayjs()) {
  const { t } = useTranslation();
  const month = useFiscalYearStart((s) => s.month);
  const day = today.startOf('day');
  const quarter = day.month(day.month() - (day.month() % QUARTER_MONTHS)).startOf('month');
  const fiscal = fiscalYearStart(day, month);

  return [
    { label: t('filter.today'), value: [day, day] },
    { label: t('filter.yesterday'), value: [day.subtract(1, 'day'), day.subtract(1, 'day')] },
    { label: t('filter.thisWeek'), value: [day.startOf('week'), day] },
    { label: t('filter.thisMonth'), value: [day.startOf('month'), day] },
    {
      label: t('filter.lastMonth'),
      value: [
        day.subtract(1, 'month').startOf('month'),
        day.subtract(1, 'month').endOf('month').startOf('day'),
      ],
    },
    { label: t('filter.thisQuarter'), value: [quarter, day] },
    { label: t('filter.thisFiscalYear'), value: [fiscal, day] },
    {
      label: t('filter.lastFiscalYear'),
      value: [fiscal.subtract(MONTHS_IN_YEAR, 'month'), fiscal.subtract(1, 'day')],
    },
  ] as { label: string; value: [Dayjs, Dayjs] }[];
}
