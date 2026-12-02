import type {
  PricingRuleDetail,
  SavePricingRuleRequest,
  SavePricingRuleSlab,
} from '@erp/api-client';
import type { LookupItem, LookupSources } from '@erp/metadata-engine';
import { API_DATE_FORMAT, formatDate } from '@erp/ui';
import { useTranslation } from 'react-i18next';
import { trimmed } from '@/common/master-data';
import { APPLIES_ON, COUNTED_ON, RULE_LOOKUPS, SLAB_ON } from './constants';

export interface SlabValue extends Partial<SavePricingRuleSlab> {
  freeItemCode?: string | null;
  freeItemName?: string | null;
}

export type RuleValues = Omit<SavePricingRuleRequest, 'targets' | 'slabs'> & {
  targets: Record<string, number[] | undefined>;
  slabs: SlabValue[];
};

export function useRuleLookups(): LookupSources {
  const { t } = useTranslation();
  const items = (key: string, values: readonly string[]): LookupItem[] =>
    values.map((id) => ({ id, name: t(`pricingRule.${key}.${id}`), isActive: true }));
  return {
    [RULE_LOOKUPS.appliesOn]: items('appliesOn', APPLIES_ON),
    [RULE_LOOKUPS.slabOn]: items('slabOn', SLAB_ON),
    [RULE_LOOKUPS.countedOn]: items('countedOn', COUNTED_ON),
  };
}

export const emptySlab = (): SlabValue => ({
  fromValue: 1,
  reward: 'percent',
  value: null,
  freeQuantity: null,
  forEvery: false,
});

export function newRule(): Partial<RuleValues> {
  return {
    validFrom: formatDate(new Date(), API_DATE_FORMAT),
    appliesOn: APPLIES_ON[0],
    slabOn: SLAB_ON[0],
    countedOn: COUNTED_ON[0],
    targets: {},
    slabs: [emptySlab()],
  };
}

export function fromDetail(detail: PricingRuleDetail): RuleValues {
  const targets: Record<string, number[]> = {};
  for (const target of detail.targets) (targets[target.kind] ??= []).push(target.valueId);
  return {
    ...detail,
    targets,
    slabs: detail.slabs.map((slab) => ({ ...slab })),
  };
}

export function toRequest(v: RuleValues): SavePricingRuleRequest {
  return {
    code: trimmed(v.code),
    name: v.name.trim(),
    validFrom: v.validFrom,
    validTo: v.validTo ?? null,
    priority: v.priority ?? null,
    isExclusive: !!v.isExclusive,
    appliesOn: v.appliesOn,
    slabOn: v.slabOn,
    countedOn: v.countedOn,
    forQuotation: !!v.forQuotation,
    forOrder: !!v.forOrder,
    forDelivery: !!v.forDelivery,
    remarks: trimmed(v.remarks),
    targets: Object.entries(v.targets ?? {}).flatMap(([kind, ids]) =>
      (ids ?? []).map((valueId) => ({ kind, valueId })),
    ),
    slabs: v.slabs.map((slab) => ({
      fromValue: slab.fromValue ?? 0,
      reward: slab.reward ?? 'percent',
      value: slab.value ?? null,
      freeItemId: slab.freeItemId ?? null,
      freeQuantity: slab.freeQuantity ?? null,
      forEvery: !!slab.forEvery,
    })),
    customData: v.customData ?? null,
  };
}
