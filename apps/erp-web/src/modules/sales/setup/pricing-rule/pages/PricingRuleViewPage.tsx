import {
  CalendarOutlined,
  EditOutlined,
  GiftOutlined,
  IdcardOutlined,
  InfoCircleOutlined,
  OrderedListOutlined,
} from '@ant-design/icons';
import {
  getGetPricingRuleQueryKey,
  problemMessage,
  useGetPricingRule,
  useGetPricingTargetKinds,
  useSetPricingRulesStatus,
  type FeatureConfig,
  type PricingRuleDetail,
  type PricingRuleSlabDetail,
} from '@erp/api-client';
import { useText, useViewTabs } from '@erp/metadata-engine';
import {
  DataTable,
  DescriptionList,
  DetailSection,
  DetailsPageLayout,
  ForbiddenResult,
  formatDate,
  formatNumber,
  StatusTag,
} from '@erp/ui';
import { App } from 'antd';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { appConfig } from '@/common/config/app.config';
import { useRefreshDocuments } from '@/common/documents/documents';
import { useCustomLookups } from '@/common/hooks/useCustomLookups';
import { useFeatureAccess } from '@/common/hooks/useFeatureAccess';
import { useFeatureConfig } from '@/common/hooks/useFeatureConfig';
import { useUnitKey } from '@/common/master-data';
import { FREE_ITEM, PRICING_RULE_FEATURE, pricingRulePaths, SLABS } from '../constants';

export function PricingRuleViewPage() {
  const { t } = useTranslation();
  const id = Number(useParams().id);
  const access = useFeatureAccess(PRICING_RULE_FEATURE);
  const config = useFeatureConfig(PRICING_RULE_FEATURE, access.view);
  const query = useGetPricingRule(id, {
    query: { queryKey: useUnitKey(getGetPricingRuleQueryKey(id)), enabled: access.view },
  });

  if (!access.view) return <ForbiddenResult />;

  if (!query.data || !config.data) {
    const loading = query.isPending || config.isPending;
    return (
      <DetailsPageLayout
        loading={loading}
        missing={!loading}
        missingTitle={t('pricingRule.notFound')}
        missingActions={[
          { key: 'back', label: t('pricingRule.backToList'), to: pricingRulePaths.list },
        ]}
      />
    );
  }

  return <PricingRuleView rule={query.data} config={config.data} />;
}

function PricingRuleView({ rule, config }: { rule: PricingRuleDetail; config: FeatureConfig }) {
  const { t } = useTranslation();
  const text = useText();
  const { message } = App.useApp();
  const access = useFeatureAccess(PRICING_RULE_FEATURE);
  const setStatus = useSetPricingRulesStatus();
  const refresh = useRefreshDocuments();
  const kinds = useGetPricingTargetKinds({ query: { staleTime: appConfig.referenceStaleMs } });
  const choice = (key: 'appliesOn' | 'slabOn' | 'countedOn') => () =>
    t(`pricingRule.${key}.${rule[key]}`);
  const tabs = useViewTabs(
    config,
    rule,
    { appliesOn: choice('appliesOn'), slabOn: choice('slabOn'), countedOn: choice('countedOn') },
    useCustomLookups(config),
  );

  const toggleStatus = async () => {
    try {
      await setStatus.mutateAsync({ data: { ids: [rule.id], isActive: !rule.isActive } });
      await refresh();
      void message.success(
        t(rule.isActive ? 'master.deactivated' : 'master.activated', { count: 1 }),
      );
    } catch (error) {
      void message.error(problemMessage(error, t('master.failed')));
    }
  };

  const targets = (kinds.data ?? []).flatMap((kind) => {
    const names = rule.targets.filter((target) => target.kind === kind.key).map((x) => x.name);
    return names.length
      ? [{ key: kind.key, label: text(kind.label), value: names.join(', ') }]
      : [];
  });
  const reward = (slab: PricingRuleSlabDetail) =>
    slab.reward === FREE_ITEM
      ? `${formatNumber(slab.freeQuantity)} × ${slab.freeItemName ?? t('pricingRule.slabs.sameItem')}`
      : formatNumber(slab.value);

  const details = (
    <>
      <DetailSection title={t('pricingRule.targets.title')}>
        {targets.length ? <DescriptionList items={targets} /> : t('pricingRule.view.everyone')}
      </DetailSection>
      <DetailSection title={t('pricingRule.slabs.title')}>
        <DataTable<PricingRuleSlabDetail>
          settingsKey={`${PRICING_RULE_FEATURE}.${SLABS}.view`}
          rowKey="id"
          dataSource={rule.slabs}
          columns={[
            {
              key: 'from',
              title: t('pricingRule.slabs.from'),
              align: 'end',
              render: (_, slab) => formatNumber(slab.fromValue),
            },
            {
              key: 'reward',
              title: t('pricingRule.slabs.reward'),
              render: (_, slab) => t(`pricingRule.reward.${slab.reward}`),
            },
            {
              key: 'value',
              title: t('pricingRule.slabs.value'),
              align: 'end',
              render: (_, slab) => reward(slab),
            },
            {
              key: 'forEvery',
              title: t('pricingRule.slabs.forEvery'),
              render: (_, slab) => (slab.forEvery ? t('common.yes') : '—'),
            },
          ]}
        />
      </DetailSection>
    </>
  );

  const from = formatDate(rule.validFrom);
  return (
    <DetailsPageLayout
      crumbs={[rule.code]}
      header={{
        backTo: pricingRulePaths.list,
        icon: <GiftOutlined />,
        tint: 'amber',
        title: rule.name,
        tags: (
          <>
            <StatusTag tone={rule.isActive ? 'success' : 'neutral'} dot>
              {rule.isActive ? t('master.active') : t('master.inactive')}
            </StatusTag>
            {rule.isExclusive && <StatusTag tone="violet">{t('pricingRule.exclusive')}</StatusTag>}
            {rule.isUsed && <StatusTag tone="info">{t('pricingRule.used')}</StatusTag>}
          </>
        ),
        meta: [
          { key: 'code', icon: <IdcardOutlined />, label: rule.code },
          {
            key: 'priority',
            icon: <OrderedListOutlined />,
            label: `${t('pricingRule.meta.priority', { value: rule.priority })} · ${t(`pricingRule.appliesOn.${rule.appliesOn}`)}`,
          },
          {
            key: 'valid',
            icon: <CalendarOutlined />,
            label: rule.validTo
              ? t('pricingRule.meta.valid', { from, to: formatDate(rule.validTo) })
              : t('pricingRule.meta.open', { from }),
          },
          ...(rule.isUsed
            ? [{ key: 'used', icon: <InfoCircleOutlined />, label: t('pricingRule.usedHint') }]
            : []),
        ],
        actions: [
          {
            key: 'edit',
            label: t('master.edit'),
            icon: <EditOutlined />,
            variant: 'primary',
            hidden: !access.edit,
            to: pricingRulePaths.edit(rule.id),
          },
          {
            key: 'more',
            label: t('common.moreActions'),
            hidden: !access.edit,
            menu: [
              {
                key: 'toggle',
                label: rule.isActive ? t('master.deactivate') : t('master.activate'),
                onClick: toggleStatus,
              },
            ],
          },
        ],
      }}
      tabs={tabs.map((tab, index) =>
        index === 0
          ? { ...tab, sections: [...tab.sections, { key: 'details', content: details }] }
          : tab,
      )}
    />
  );
}
