import {
  CalendarOutlined,
  EditOutlined,
  IdcardOutlined,
  InfoCircleOutlined,
  TagsOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import {
  getGetPriceListQueryKey,
  problemMessage,
  useGetPriceList,
  useSetPriceListsStatus,
  type FeatureConfig,
  type PriceListDetail,
} from '@erp/api-client';
import { useViewTabs } from '@erp/metadata-engine';
import {
  DetailsPageLayout,
  ForbiddenResult,
  formatDate,
  formatMoney,
  formatNumber,
  StatusTag,
} from '@erp/ui';
import { App } from 'antd';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { useRefreshDocuments } from '@/common/documents/documents';
import { LineConfig } from '@/common/documents/line-fields';
import { LinesView } from '@/common/documents/LinesView';
import { useCustomLookups } from '@/common/hooks/useCustomLookups';
import { useFeatureAccess } from '@/common/hooks/useFeatureAccess';
import { useFeatureConfig } from '@/common/hooks/useFeatureConfig';
import { useUnitKey } from '@/common/master-data';
import { PRICE_LIST_FEATURE, priceListPaths } from '../constants';

export function PriceListViewPage() {
  const { t } = useTranslation();
  const id = Number(useParams().id);
  const access = useFeatureAccess(PRICE_LIST_FEATURE);
  const config = useFeatureConfig(PRICE_LIST_FEATURE, access.view);
  const query = useGetPriceList(id, {
    query: { queryKey: useUnitKey(getGetPriceListQueryKey(id)), enabled: access.view },
  });

  if (!access.view) return <ForbiddenResult />;

  if (!query.data || !config.data) {
    const loading = query.isPending || config.isPending;
    return (
      <DetailsPageLayout
        loading={loading}
        missing={!loading}
        missingTitle={t('priceList.notFound')}
        missingActions={[
          { key: 'back', label: t('priceList.backToList'), to: priceListPaths.list },
        ]}
      />
    );
  }

  return <PriceListView list={query.data} config={config.data} />;
}

function PriceListView({ list, config }: { list: PriceListDetail; config: FeatureConfig }) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const access = useFeatureAccess(PRICE_LIST_FEATURE);
  const setStatus = useSetPriceListsStatus();
  const refresh = useRefreshDocuments();
  const tabs = useViewTabs(config, list, {}, useCustomLookups(config));

  const toggleStatus = async () => {
    try {
      await setStatus.mutateAsync({ data: { ids: [list.id], isActive: !list.isActive } });
      await refresh();
      void message.success(
        t(list.isActive ? 'master.deactivated' : 'master.activated', { count: 1 }),
      );
    } catch (error) {
      void message.error(problemMessage(error, t('master.failed')));
    }
  };

  const target = list.customerName ?? list.customerGroupName ?? list.priceTypeName ?? '';
  const from = formatDate(list.validFrom);
  const lines = (
    <LineConfig.Provider value={config}>
      <LinesView
        rows={list.lines}
        quantityTitle={t('priceList.lines.fromQuantity')}
        columns={[
          {
            key: 'price',
            title: t('priceList.lines.price'),
            align: 'end',
            render: (_, line) => formatMoney(line.price),
          },
        ]}
        totals={[
          {
            key: 'items',
            label: t('priceList.col.items'),
            value: formatNumber(new Set(list.lines.map((line) => line.itemId)).size, 0),
            strong: true,
          },
        ]}
      />
    </LineConfig.Provider>
  );

  return (
    <DetailsPageLayout
      crumbs={[list.code]}
      header={{
        backTo: priceListPaths.list,
        icon: <TagsOutlined />,
        tint: 'green',
        title: list.name,
        tags: (
          <>
            <StatusTag tone={list.isActive ? 'success' : 'neutral'} dot>
              {list.isActive ? t('master.active') : t('master.inactive')}
            </StatusTag>
            {list.isUsed && <StatusTag tone="info">{t('priceList.used')}</StatusTag>}
          </>
        ),
        meta: [
          { key: 'code', icon: <IdcardOutlined />, label: list.code },
          { key: 'target', icon: <TeamOutlined />, label: t('priceList.meta.for', { target }) },
          {
            key: 'valid',
            icon: <CalendarOutlined />,
            label: list.validTo
              ? t('priceList.meta.valid', { from, to: formatDate(list.validTo) })
              : t('priceList.meta.open', { from }),
          },
          ...(list.isUsed
            ? [{ key: 'used', icon: <InfoCircleOutlined />, label: t('priceList.usedHint') }]
            : []),
        ],
        actions: [
          {
            key: 'edit',
            label: t('master.edit'),
            icon: <EditOutlined />,
            variant: 'primary',
            hidden: !access.edit,
            to: priceListPaths.edit(list.id),
          },
          {
            key: 'more',
            label: t('common.moreActions'),
            hidden: !access.edit,
            menu: [
              {
                key: 'toggle',
                label: list.isActive ? t('master.deactivate') : t('master.activate'),
                onClick: toggleStatus,
              },
            ],
          },
        ],
      }}
      tabs={tabs.map((tab, index) =>
        index === 0
          ? { ...tab, sections: [...tab.sections, { key: 'lines', content: lines }] }
          : tab,
      )}
    />
  );
}
