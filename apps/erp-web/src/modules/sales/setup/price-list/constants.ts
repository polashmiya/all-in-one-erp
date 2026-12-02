import { featurePath } from '@/common/constants/routes';
import { DOCUMENT_LOOKUPS, pathsOf } from '@/common/documents/documents';
import { SALES_MODULE } from '../../sales';

export const PRICE_LIST_FEATURE = 'sales.price-list';
export const PRICE_LIST_PATH = featurePath(SALES_MODULE, 'price-list');

export const priceListPaths = pathsOf(PRICE_LIST_PATH);

export const PRICE_LIST_LOOKUPS = {
  customer: DOCUMENT_LOOKUPS.customer,
  customerGroup: 'customer-group',
  priceType: 'price-type',
} as const;

export const PRICE_LIST_LOOKUP_LISTS = [
  PRICE_LIST_LOOKUPS.customerGroup,
  PRICE_LIST_LOOKUPS.priceType,
];

export const PRICE_LIST_TARGETS = ['customerId', 'customerGroupId', 'priceTypeId'] as const;
