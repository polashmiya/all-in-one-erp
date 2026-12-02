import { featurePath } from '@/common/constants/routes';
import { pathsOf } from '@/common/documents/documents';
import { SALES_MODULE } from '../../sales';

export const PRICING_RULE_FEATURE = 'sales.pricing-rule';
export const PRICING_RULE_PATH = featurePath(SALES_MODULE, 'pricing-rule');

export const pricingRulePaths = pathsOf(PRICING_RULE_PATH);

export const RULE_LOOKUPS = {
  appliesOn: 'pricing-applies-on',
  slabOn: 'pricing-slab-on',
  countedOn: 'pricing-counted-on',
} as const;

export const APPLIES_ON = ['line', 'order'] as const;
export const SLAB_ON = ['quantity', 'amount'] as const;
export const COUNTED_ON = ['line', 'all'] as const;
export const REWARDS = ['percent', 'amount', 'unit', 'rate', 'free'] as const;
export const ORDER_REWARDS: readonly string[] = ['percent', 'amount'];

export const ON_ORDER = 'order';
export const FREE_ITEM = 'free';
export const PERCENT = 'percent';
export const PERCENT_MAX = 100;
export const SLABS_MAX = 20;
export const TARGETS = 'targets';
export const SLABS = 'slabs';

export const CUSTOMER_SIDES = ['customer', 'document'];
