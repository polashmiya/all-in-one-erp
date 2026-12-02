import { getGetRecordAuditQueryKey, useGetRecordAudit } from '@erp/api-client';
import { DescriptionList, DetailSection, formatDateTime, type DescriptionItem } from '@erp/ui';
import { useTranslation } from 'react-i18next';
import { useUnitKey } from '../master-data';

const by = (at: string | null | undefined, name: string | null | undefined) =>
  at ? [formatDateTime(at), name].filter(Boolean).join(' · ') : null;

export function RecordInfo({
  feature,
  id,
  title,
  items = [],
}: {
  feature: string;
  id: number;
  title: string;
  items?: DescriptionItem[];
}) {
  const { t } = useTranslation();
  const params = { feature, id };
  const audit = useGetRecordAudit(params, {
    query: { queryKey: useUnitKey(getGetRecordAuditQueryKey(params)) },
  });

  return (
    <DetailSection title={title}>
      <DescriptionList
        items={[
          ...items,
          {
            key: 'created',
            label: t('master.info.created'),
            value: by(audit.data?.createdAt, audit.data?.createdBy),
          },
          {
            key: 'updated',
            label: t('master.info.updated'),
            value: by(audit.data?.modifiedAt, audit.data?.modifiedBy),
          },
        ]}
      />
    </DetailSection>
  );
}
