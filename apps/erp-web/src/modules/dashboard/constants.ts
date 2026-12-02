export type DashboardRange = 'today' | '7d' | '30d' | 'qtr';
export type ChartRange = '12m' | '6m' | '30d';

export const RANGES: DashboardRange[] = ['today', '7d', '30d', 'qtr'];
export const CHART_RANGES: ChartRange[] = ['12m', '6m', '30d'];
export const DEFAULT_RANGE: DashboardRange = '30d';
export const DEFAULT_CHART: ChartRange = '12m';
