import {
  getGetDocumentLinksQueryKey,
  useGetDocumentLinks,
  type ApprovalProgress,
} from '@erp/api-client';
import type { DetailsSection } from '@erp/ui';
import { useTranslation } from 'react-i18next';
import { ApprovalSteps } from '@/common/approval/ApprovalSteps';
import { RecordInfo } from '@/common/master-data/components/RecordInfo';
import { useUnitKey } from '@/common/master-data/master-data';
import { LinkedDocuments } from './LinkedDocuments';

export function useDocumentSections(
  feature: string,
  document: { id: number },
  progress?: ApprovalProgress,
): DetailsSection[] {
  const { t } = useTranslation();
  const params = { feature, id: document.id };
  const links = useGetDocumentLinks(params, {
    query: { queryKey: useUnitKey(getGetDocumentLinksQueryKey(params)) },
  });

  const record: DetailsSection = {
    key: 'record',
    content: (
      <RecordInfo feature={feature} id={document.id} title={t('document.side.recordInfo')} />
    ),
  };

  return [
    ...(progress?.steps.length
      ? [{ key: 'approval', content: <ApprovalSteps steps={progress.steps} /> }]
      : []),
    ...(links.data?.length
      ? [{ key: 'links', content: <LinkedDocuments links={links.data} /> }]
      : []),
    record,
  ];
}
