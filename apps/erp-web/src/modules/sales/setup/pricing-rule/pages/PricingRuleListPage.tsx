import {
  getListPricingRulesQueryKey,
  listPricingRules,
  useListPricingRules,
  useSetPricingRulesStatus,
  type PricingRuleRow,
} from '@erp/api-client';
import { useConfigColumns } from '@erp/metadata-engine';
import { useListState, withDraft } from '@erp/ui';
import { keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { appConfig } from '@/common/config/app.config';
import { useRefreshDocuments } from '@/common/documents/documents';
import { useConfigFilters } from '@/common/hooks/useConfigFilters';
import { useFeatureAccess } from '@/common/hooks/useFeatureAccess';
import { useFeatureConfig } from '@/common/hooks/useFeatureConfig';
import { selectCurrentUnit, useAuthStore } from '@/common/store/auth-store';
import {
  EXPORT_PAGE_SIZE,
  listParams,
  MasterListPage,
  RecordNameCell,
  useUnitKey,
  type StatusView,
} from '@/common/master-data';
import { PRICING_RULE_FEATURE, pricingRulePaths, RULE_LOOKUPS } from '../constants';
import { useRuleLookups } from '../pricing-rule-form';

type Filters = { appliesOn: string | null };

export function PricingRuleListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const unit = useAuthStore(selectCurrentUnit);
  const access = useFeatureAccess(PRICING_RULE_FEATURE);
  const refresh = useRefreshDocuments();
  const list = useListState<Filters, StatusView>({
    filters: { appliesOn: null },
    view: 'all',
    pageSize: appConfig.defaultPageSize,
  });

  const params = { ...listParams(list.query), appliesOn: list.filters.appliesOn ?? undefined };
  const query = useListPricingRules(params, {
    query: {
      queryKey: useUnitKey(getListPricingRulesQueryKey(params)),
      placeholderData: keepPreviousData,
      enabled: access.view,
    },
  });
  const config = useFeatureConfig(PRICING_RULE_FEATURE, access.view);
  const lookups = useRuleLookups();
  const setStatus = useSetPricingRulesStatus();

  const filters = useConfigFilters<keyof Filters>(config.data, {
    appliesOn: lookups[RULE_LOOKUPS.appliesOn],
  });
  const appliesOn = (row: PricingRuleRow) => t(`pricingRule.appliesOn.${row.appliesOn}`);

  const { columns, csvColumns } = useConfigColumns<PricingRuleRow>(config.data, {
    name: {
      render: (row, index) => (
        <RecordNameCell
          name={row.name}
          index={index}
          subtitle={row.code}
          onOpen={() => navigate(pricingRulePaths.view(row.id))}
        />
      ),
    },
    appliesOn: { render: appliesOn, csv: appliesOn },
  });

  return (
    <MasterListPage<PricingRuleRow, Filters>
      feature={PRICING_RULE_FEATURE}
      title={t('pricingRule.title')}
      subtitle={t('pricingRule.subtitle', { unit: unit?.name ?? '' })}
      newLabel={t('pricingRule.new')}
      search={{ label: t('pricingRule.searchLabel'), placeholder: t('pricingRule.search') }}
      list={list}
      filters={filters}
      data={query.data}
      loading={query.isFetching || config.isPending}
      columns={columns}
      csvColumns={csvColumns}
      exportFile={t('pricingRule.exportFile')}
      fetchAll={() =>
        listPricingRules({ ...params, page: 1, pageSize: EXPORT_PAGE_SIZE }).then((r) => r.items)
      }
      empty={{ title: t('pricingRule.emptyTitle'), description: t('pricingRule.emptyText') }}
      onCreate={(draftId) => navigate(withDraft(pricingRulePaths.create, draftId))}
      onEdit={(row) => navigate(pricingRulePaths.edit(row.id))}
      onView={(row) => navigate(pricingRulePaths.view(row.id))}
      onSetStatus={(ids, isActive) =>
        setStatus.mutateAsync({ data: { ids, isActive } }).then(refresh)
      }
    />
  );
}
