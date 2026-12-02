import type { DocumentLink } from '@erp/api-client';
import { DetailSection, formatDate, formatMoney, TitleCell } from '@erp/ui';
import { Table, type TableColumnsType } from 'antd';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { documentLink } from '@/modules/document-registry';
import { ApprovalStatusTag } from './ApprovalStatusTag';

export function LinkedDocuments({ links }: { links: DocumentLink[] }) {
  const { t } = useTranslation();

  const columns: TableColumnsType<DocumentLink> = [
    {
      key: 'document',
      title: t('document.links.colDocument'),
      render: (_, row) => {
        const target = documentLink(row.feature);
        const title = row.current ? (
          <b>{row.code}</b>
        ) : target ? (
          <Link to={target.path(row.id)}>{row.code}</Link>
        ) : (
          row.code
        );
        return (
          <TitleCell
            title={title}
            subtitle={[target ? t(target.label) : row.feature, row.party]
              .filter(Boolean)
              .join(' · ')}
          />
        );
      },
    },
    { key: 'date', title: t('document.links.colDate'), render: (_, row) => formatDate(row.date) },
    {
      key: 'amount',
      title: t('document.links.colAmount'),
      align: 'end',
      render: (_, row) => formatMoney(row.amount),
    },
    {
      key: 'status',
      title: t('document.links.colStatus'),
      render: (_, row) => <ApprovalStatusTag status={row.status} />,
    },
  ];

  return (
    <DetailSection title={t('document.links.title')} description={t('document.links.text')}>
      <Table<DocumentLink>
        className="erp-table"
        size="small"
        rowKey={(row) => `${row.feature}:${row.id}`}
        columns={columns}
        dataSource={links}
        pagination={false}
        scroll={{ x: 'max-content' }}
      />
    </DetailSection>
  );
}
