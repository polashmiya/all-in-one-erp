import type { RouteObject } from 'react-router';
import { PRICING_RULE_PATH } from './constants';

export const pricingRuleRoutes: RouteObject[] = [
  {
    path: PRICING_RULE_PATH.slice(1),
    children: [
      {
        index: true,
        lazy: async () => ({
          Component: (await import('./pages/PricingRuleListPage')).PricingRuleListPage,
        }),
      },
      {
        path: 'new',
        lazy: async () => ({
          Component: (await import('./pages/PricingRuleFormPage')).PricingRuleFormPage,
        }),
      },
      {
        path: ':id',
        lazy: async () => ({
          Component: (await import('./pages/PricingRuleViewPage')).PricingRuleViewPage,
        }),
      },
      {
        path: ':id/edit',
        lazy: async () => ({
          Component: (await import('./pages/PricingRuleFormPage')).PricingRuleFormPage,
        }),
      },
    ],
  },
];
