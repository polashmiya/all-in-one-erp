import { useGetPricingTargetKinds, type TargetKind } from '@erp/api-client';
import { useText } from '@erp/metadata-engine';
import { DetailSection, Field, FieldSection } from '@erp/ui';
import { useTranslation } from 'react-i18next';
import { appConfig } from '@/common/config/app.config';
import { CUSTOMER_SIDES, TARGETS } from '../constants';
import { TargetSelect } from './TargetSelect';

export function RuleTargets({ names }: { names: Record<string, string> }) {
  const { t } = useTranslation();
  const text = useText();
  const kinds = useGetPricingTargetKinds({ query: { staleTime: appConfig.referenceStaleMs } });

  const fields = (list: TargetKind[]) =>
    list.map((kind) => (
      <Field key={kind.key} name={[TARGETS, kind.key]} label={text(kind.label)}>
        <TargetSelect kind={kind.key} names={names} placeholder={t('pricingRule.targets.any')} />
      </Field>
    ));
  const all = kinds.data ?? [];

  return (
    <DetailSection
      title={t('pricingRule.targets.title')}
      description={t('pricingRule.targets.description')}
    >
      <FieldSection title={t('pricingRule.targets.customer')}>
        {fields(all.filter((kind) => CUSTOMER_SIDES.includes(kind.side)))}
      </FieldSection>
      <FieldSection title={t('pricingRule.targets.item')}>
        {fields(all.filter((kind) => !CUSTOMER_SIDES.includes(kind.side)))}
      </FieldSection>
    </DetailSection>
  );
}
