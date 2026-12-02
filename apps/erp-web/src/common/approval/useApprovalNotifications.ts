import { getGetApprovalInboxQueryKey, useGetApprovalInbox } from '@erp/api-client';
import { formatMoney, type ShellNotifications } from '@erp/ui';
import { useTranslation } from 'react-i18next';
import { appConfig } from '@/common/config/app.config';
import { useFeatureAccess } from '@/common/hooks/useFeatureAccess';
import { useUnitKey } from '@/common/master-data/master-data';
import { documentLink } from '@/modules/document-registry';
import { MY_APPROVALS_FEATURE, MY_APPROVALS_PATH } from '@/modules/approval/my-approvals/constants';

const SHOWN = 5;
const params = { view: 'waiting', pageSize: SHOWN };

export function useApprovalNotifications(): ShellNotifications | undefined {
  const { t } = useTranslation();
  const access = useFeatureAccess(MY_APPROVALS_FEATURE);
  const inbox = useGetApprovalInbox(params, {
    query: {
      queryKey: useUnitKey(getGetApprovalInboxQueryKey(params)),
      enabled: access.view,
      refetchInterval: appConfig.notificationPollMs,
    },
  });
  if (!access.view || !inbox.data) return undefined;

  return {
    count: inbox.data.counts.waiting,
    viewAllTo: MY_APPROVALS_PATH,
    items: inbox.data.items.flatMap((row) => {
      const link = documentLink(row.feature);
      if (!link) return [];
      return {
        key: `${row.feature}:${row.id}`,
        title: `${t(link.label)} · ${row.code}`,
        description: [row.requestedBy, row.party, formatMoney(row.amount)]
          .filter(Boolean)
          .join(' · '),
        to: link.path(row.id),
      };
    }),
  };
}
