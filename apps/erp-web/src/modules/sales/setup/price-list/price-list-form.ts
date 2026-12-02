import {
  getGetCustomerOptionsQueryKey,
  useGetCustomerOptions,
  type PriceListDetail,
  type SavePriceListLine,
  type SavePriceListRequest,
} from '@erp/api-client';
import type { FieldBehavior, LookupSources } from '@erp/metadata-engine';
import { API_DATE_FORMAT, formatDate } from '@erp/ui';
import { useLookupLists } from '@/common/hooks/useLookupLists';
import { trimmed, useUnitKey } from '@/common/master-data';
import { PRICE_LIST_LOOKUP_LISTS, PRICE_LIST_LOOKUPS, PRICE_LIST_TARGETS } from './constants';

export interface PriceListLineValue extends Partial<SavePriceListLine> {
  itemCode?: string;
  itemName?: string;
  uomName?: string;
}

export type PriceListValues = Omit<SavePriceListRequest, 'lines'> & {
  lines: PriceListLineValue[];
};

export function usePriceListLookups(enabled = true): LookupSources {
  const lists = useLookupLists(PRICE_LIST_LOOKUP_LISTS, enabled);
  const customers = useGetCustomerOptions({
    query: { queryKey: useUnitKey(getGetCustomerOptionsQueryKey()), enabled },
  });
  return { ...lists, [PRICE_LIST_LOOKUPS.customer]: customers.data };
}

export const targetBehaviors: Record<string, FieldBehavior> = Object.fromEntries(
  PRICE_LIST_TARGETS.map((key) => [
    key,
    {
      watch: PRICE_LIST_TARGETS.filter((other) => other !== key),
      state: (values) => ({
        disabled: PRICE_LIST_TARGETS.some((other) => other !== key && values[other] != null),
      }),
    },
  ]),
);

export const emptyLine = (): PriceListLineValue => ({ quantity: 1 });

export function newPriceList(): Partial<PriceListValues> {
  return {
    validFrom: formatDate(new Date(), API_DATE_FORMAT),
    ...Object.fromEntries(PRICE_LIST_TARGETS.map((key) => [key, null])),
    lines: [],
  };
}

export function fromDetail(detail: PriceListDetail): PriceListValues {
  return {
    ...detail,
    lines: detail.lines.map((line) => ({
      itemId: line.itemId,
      itemCode: line.itemCode,
      itemName: line.itemName,
      uomName: line.uomName,
      quantity: line.quantity,
      price: line.price,
    })),
  };
}

export function toRequest(v: PriceListValues): SavePriceListRequest {
  return {
    code: trimmed(v.code),
    name: v.name.trim(),
    customerId: v.customerId ?? null,
    customerGroupId: v.customerGroupId ?? null,
    priceTypeId: v.priceTypeId ?? null,
    validFrom: v.validFrom,
    validTo: v.validTo ?? null,
    remarks: trimmed(v.remarks),
    lines: v.lines.map((line) => ({
      itemId: line.itemId ?? 0,
      quantity: line.quantity ?? 0,
      price: line.price ?? 0,
    })),
    customData: v.customData ?? null,
  };
}
