import {
  getGetPricingRuleQueryKey,
  useCreatePricingRule,
  useGetPricingRule,
  useUpdatePricingRule,
  recordVersion,
} from '@erp/api-client';
import { defaultValues } from '@erp/metadata-engine';
import { ForbiddenResult, PageState } from '@erp/ui';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { DocumentForm } from '@/common/documents/DocumentForm';
import { useFormDraft } from '@/common/hooks/useDrafts';
import { useFeatureAccess } from '@/common/hooks/useFeatureAccess';
import { useFeatureConfig } from '@/common/hooks/useFeatureConfig';
import { useUnitKey } from '@/common/master-data';
import { RuleSlabs } from '../components/RuleSlabs';
import { RuleTargets } from '../components/RuleTargets';
import { PRICING_RULE_FEATURE, pricingRulePaths } from '../constants';
import {
  fromDetail,
  newRule,
  toRequest,
  useRuleLookups,
  type RuleValues,
} from '../pricing-rule-form';

export function PricingRuleFormPage() {
  const { t } = useTranslation();
  const id = Number(useParams().id ?? 0);
  const access = useFeatureAccess(PRICING_RULE_FEATURE);
  const allowed = id ? access.edit : access.create;
  const config = useFeatureConfig(PRICING_RULE_FEATURE, allowed);
  const draft = useFormDraft<RuleValues>(PRICING_RULE_FEATURE, allowed && !id);
  const source = useGetPricingRule(id, {
    query: { queryKey: useUnitKey(getGetPricingRuleQueryKey(id)), enabled: allowed && id > 0 },
  });
  const lookups = useRuleLookups();
  const create = useCreatePricingRule();
  const update = useUpdatePricingRule({ request: recordVersion(source.data) });

  if (!allowed) return <ForbiddenResult />;

  const loading = (id > 0 && source.isPending) || config.isPending || draft.loading;
  const record = id ? source.data : undefined;
  const names = Object.fromEntries(
    (record?.targets ?? []).map((target) => [`${target.kind}:${target.valueId}`, target.name]),
  );

  return (
    <PageState
      loading={loading}
      missing={!loading && ((id > 0 && !record) || !config.data)}
      missingTitle={t('pricingRule.notFound')}
      missingActions={[
        { key: 'back', label: t('pricingRule.backToList'), to: pricingRulePaths.list },
      ]}
    >
      {config.data && (
        <DocumentForm<RuleValues>
          key={id || 'new'}
          config={config.data}
          record={record}
          draft={draft}
          initialValues={
            record
              ? fromDetail(record)
              : { ...defaultValues(config.data), ...newRule(), ...draft.values }
          }
          options={{ lookups }}
          lines={
            <>
              <RuleTargets names={names} />
              <RuleSlabs />
            </>
          }
          paths={pricingRulePaths}
          texts={{
            newTitle: t('pricingRule.form.newTitle'),
            editTitle: t('pricingRule.form.editTitle'),
            save: t('pricingRule.form.save'),
            saved: (code) => t('pricingRule.form.saved', { code }),
          }}
          saving={create.isPending || update.isPending}
          onSave={(values, recordId) => {
            const data = toRequest(values);
            return recordId
              ? update.mutateAsync({ id: recordId, data })
              : create.mutateAsync({ data });
          }}
        />
      )}
    </PageState>
  );
}
