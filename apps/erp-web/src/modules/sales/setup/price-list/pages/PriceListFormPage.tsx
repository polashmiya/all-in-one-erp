import {
  getGetPriceListQueryKey,
  useCreatePriceList,
  useGetPriceList,
  useUpdatePriceList,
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
import { PriceListLines } from '../components/PriceListLines';
import { PRICE_LIST_FEATURE, priceListPaths } from '../constants';
import {
  fromDetail,
  newPriceList,
  targetBehaviors,
  toRequest,
  usePriceListLookups,
  type PriceListValues,
} from '../price-list-form';

export function PriceListFormPage() {
  const { t } = useTranslation();
  const id = Number(useParams().id ?? 0);
  const access = useFeatureAccess(PRICE_LIST_FEATURE);
  const allowed = id ? access.edit : access.create;
  const config = useFeatureConfig(PRICE_LIST_FEATURE, allowed);
  const draft = useFormDraft<PriceListValues>(PRICE_LIST_FEATURE, allowed && !id);
  const source = useGetPriceList(id, {
    query: { queryKey: useUnitKey(getGetPriceListQueryKey(id)), enabled: allowed && id > 0 },
  });
  const lookups = usePriceListLookups(allowed);
  const create = useCreatePriceList();
  const update = useUpdatePriceList({ request: recordVersion(source.data) });

  if (!allowed) return <ForbiddenResult />;

  const loading = (id > 0 && source.isPending) || config.isPending || draft.loading;
  const record = id ? source.data : undefined;

  return (
    <PageState
      loading={loading}
      missing={!loading && ((id > 0 && !record) || !config.data)}
      missingTitle={t('priceList.notFound')}
      missingActions={[{ key: 'back', label: t('priceList.backToList'), to: priceListPaths.list }]}
    >
      {config.data && (
        <DocumentForm<PriceListValues>
          key={id || 'new'}
          config={config.data}
          record={record}
          draft={draft}
          initialValues={
            record
              ? fromDetail(record)
              : { ...defaultValues(config.data), ...newPriceList(), ...draft.values }
          }
          options={{ lookups, behaviors: targetBehaviors }}
          lines={<PriceListLines />}
          paths={priceListPaths}
          texts={{
            newTitle: t('priceList.form.newTitle'),
            editTitle: t('priceList.form.editTitle'),
            save: t('priceList.form.save'),
            saved: (code) => t('priceList.form.saved', { code }),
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
