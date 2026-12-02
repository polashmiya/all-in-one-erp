import {
  getListPriceListsQueryKey,
  listPriceLists,
  useListPriceLists,
  useSetPriceListsStatus,
  type PriceListRow,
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
  idParam,
  listParams,
  MasterListPage,
  RecordNameCell,
  useUnitKey,
  type StatusView,
} from '@/common/master-data';
import { PRICE_LIST_FEATURE, PRICE_LIST_LOOKUPS, priceListPaths } from '../constants';
import { usePriceListLookups } from '../price-list-form';

type Filters = {
  customerId: string | null;
  customerGroupId: string | null;
  priceTypeId: string | null;
};

export function PriceListListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const unit = useAuthStore(selectCurrentUnit);
  const access = useFeatureAccess(PRICE_LIST_FEATURE);
  const refresh = useRefreshDocuments();
  const list = useListState<Filters, StatusView>({
    filters: { customerId: null, customerGroupId: null, priceTypeId: null },
    view: 'all',
    pageSize: appConfig.defaultPageSize,
  });

  const params = {
    ...listParams(list.query),
    customerId: idParam(list.filters.customerId),
    customerGroupId: idParam(list.filters.customerGroupId),
    priceTypeId: idParam(list.filters.priceTypeId),
  };
  const query = useListPriceLists(params, {
    query: {
      queryKey: useUnitKey(getListPriceListsQueryKey(params)),
      placeholderData: keepPreviousData,
      enabled: access.view,
    },
  });
  const config = useFeatureConfig(PRICE_LIST_FEATURE, access.view);
  const lookups = usePriceListLookups(access.view);
  const setStatus = useSetPriceListsStatus();

  const filters = useConfigFilters<keyof Filters>(config.data, {
    customerId: lookups[PRICE_LIST_LOOKUPS.customer],
    customerGroupId: lookups[PRICE_LIST_LOOKUPS.customerGroup],
    priceTypeId: lookups[PRICE_LIST_LOOKUPS.priceType],
  });

  const { columns, csvColumns } = useConfigColumns<PriceListRow>(config.data, {
    name: {
      render: (row, index) => (
        <RecordNameCell
          name={row.name}
          index={index}
          subtitle={row.code}
          onOpen={() => navigate(priceListPaths.view(row.id))}
        />
      ),
    },
  });

  return (
    <MasterListPage<PriceListRow, Filters>
      feature={PRICE_LIST_FEATURE}
      title={t('priceList.title')}
      subtitle={t('priceList.subtitle', { unit: unit?.name ?? '' })}
      newLabel={t('priceList.new')}
      search={{ label: t('priceList.searchLabel'), placeholder: t('priceList.search') }}
      list={list}
      filters={filters}
      data={query.data}
      loading={query.isFetching || config.isPending}
      columns={columns}
      csvColumns={csvColumns}
      exportFile={t('priceList.exportFile')}
      fetchAll={() =>
        listPriceLists({ ...params, page: 1, pageSize: EXPORT_PAGE_SIZE }).then((r) => r.items)
      }
      empty={{ title: t('priceList.emptyTitle'), description: t('priceList.emptyText') }}
      onCreate={(draftId) => navigate(withDraft(priceListPaths.create, draftId))}
      onEdit={(row) => navigate(priceListPaths.edit(row.id))}
      onView={(row) => navigate(priceListPaths.view(row.id))}
      onSetStatus={(ids, isActive) =>
        setStatus.mutateAsync({ data: { ids, isActive } }).then(refresh)
      }
    />
  );
}
