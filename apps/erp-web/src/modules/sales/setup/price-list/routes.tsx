import type { RouteObject } from 'react-router';
import { PRICE_LIST_PATH } from './constants';

export const priceListRoutes: RouteObject[] = [
  {
    path: PRICE_LIST_PATH.slice(1),
    children: [
      {
        index: true,
        lazy: async () => ({
          Component: (await import('./pages/PriceListListPage')).PriceListListPage,
        }),
      },
      {
        path: 'new',
        lazy: async () => ({
          Component: (await import('./pages/PriceListFormPage')).PriceListFormPage,
        }),
      },
      {
        path: ':id',
        lazy: async () => ({
          Component: (await import('./pages/PriceListViewPage')).PriceListViewPage,
        }),
      },
      {
        path: ':id/edit',
        lazy: async () => ({
          Component: (await import('./pages/PriceListFormPage')).PriceListFormPage,
        }),
      },
    ],
  },
];
