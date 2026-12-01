import { LINES_VIEW } from '@/common/documents/documents';
import { BankOutlined, CalendarOutlined, ShopOutlined, WalletOutlined } from '@ant-design/icons';
import {
  getGetPurchasePaymentQueryKey,
  useGetPurchasePayment,
  type PurchasePaymentLineDetail,
} from '@erp/api-client';
import {
  DataTable,
  DetailSection,
  DetailsPageLayout,
  ForbiddenResult,
  formatDate,
  formatMoney,
  TitleCell,
} from '@erp/ui';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { useFeatureAccess } from '@/common/hooks/useFeatureAccess';
import { useFeatureConfig } from '@/common/hooks/useFeatureConfig';
import { useUnitKey } from '@/common/master-data';
import { DocumentView } from '@/common/documents/DocumentView';
import { LineTotals } from '@/common/documents/LineTotals';
import { receivePaths } from '../../purchase-receive/constants';
import { PAYMENT_FEATURE, paymentPaths } from '../constants';
import { paymentCalls } from '../payment-form';
import '@/common/documents/documents.css';

type MoneyKey =
  | 'billAmount'
  | 'due'
  | 'paymentAmount'
  | 'vds'
  | 'tds'
  | 'discountAmount'
  | 'advanceAdjusted'
  | 'settledAmount';

export function PaymentViewPage() {
  const { t } = useTranslation();
  const id = Number(useParams().id);
  const access = useFeatureAccess(PAYMENT_FEATURE);
  const config = useFeatureConfig(PAYMENT_FEATURE, access.view);
  const query = useGetPurchasePayment(id, {
    query: { queryKey: useUnitKey(getGetPurchasePaymentQueryKey(id)), enabled: access.view },
  });

  if (!access.view) return <ForbiddenResult />;

  const payment = query.data;
  if (!payment || !config.data) {
    const loading = query.isPending || config.isPending;
    return (
      <DetailsPageLayout
        loading={loading}
        missing={!loading}
        missingTitle={t('payment.notFound')}
        missingActions={[{ key: 'back', label: t('payment.backToList'), to: paymentPaths.list }]}
      />
    );
  }

  const money = (key: MoneyKey, title: string) => ({
    key,
    title,
    align: 'end' as const,
    render: (_: unknown, line: PurchasePaymentLineDetail) => formatMoney(line[key]),
  });

  return (
    <DocumentView
      document={payment}
      config={config.data}
      feature={PAYMENT_FEATURE}
      paths={paymentPaths}
      calls={paymentCalls}
      icon={<WalletOutlined />}
      tag={payment.isAdvance ? t('payment.advance') : payment.paymentMethodName}
      renderers={{
        advanceAmount: () => (payment.isAdvance ? formatMoney(payment.paymentAmount) : null),
      }}
      meta={[
        { key: 'supplier', icon: <ShopOutlined />, label: payment.supplierName },
        {
          key: 'date',
          icon: <CalendarOutlined />,
          label: t('payment.meta.paid', { date: formatDate(payment.paymentDate) }),
        },
        {
          key: 'instrument',
          icon: <BankOutlined />,
          label: [
            payment.bankAccountName,
            payment.instrumentNo,
            payment.instrumentDate && formatDate(payment.instrumentDate),
          ]
            .filter(Boolean)
            .join(' · '),
        },
      ]}
      lines={
        payment.isAdvance ? (
          <DetailSection title={t('payment.lines.title')}>
            <span>{t('payment.lines.advanceDescription')}</span>
          </DetailSection>
        ) : (
          <DetailSection
            title={t('payment.lines.title')}
            description={t('payment.billCount', { count: payment.lines.length })}
          >
            <div className="erp-lines">
              <DataTable<PurchasePaymentLineDetail>
                settingsKey={`${PAYMENT_FEATURE}.${LINES_VIEW}`}
                rowKey="id"
                dataSource={payment.lines}
                columns={[
                  {
                    key: 'bill',
                    title: t('payment.lines.bill'),
                    render: (_, line) => (
                      <TitleCell
                        title={
                          <Link to={receivePaths.view(line.purchaseReceiveId)}>
                            {line.purchaseReceiveCode}
                          </Link>
                        }
                        subtitle={[formatDate(line.receiveDate), line.purchaseOrderName]
                          .filter(Boolean)
                          .join(' · ')}
                      />
                    ),
                  },
                  money('billAmount', t('payment.lines.billAmount')),
                  money('due', t('payment.lines.due')),
                  money('paymentAmount', t('payment.lines.paymentAmount')),
                  money('vds', t('payment.lines.vds')),
                  money('tds', t('payment.lines.tds')),
                  money('discountAmount', t('payment.lines.discountAmount')),
                  money('advanceAdjusted', t('payment.lines.advanceAdjusted')),
                  money('settledAmount', t('payment.lines.settled')),
                ]}
              />
              <div className="erp-lines__footer">
                <span />
                <LineTotals
                  items={[
                    {
                      key: 'payment',
                      label: t('payment.totals.payment'),
                      value: formatMoney(payment.paymentAmount),
                    },
                    { key: 'vds', label: t('payment.totals.vds'), value: formatMoney(payment.vds) },
                    { key: 'tds', label: t('payment.totals.tds'), value: formatMoney(payment.tds) },
                    {
                      key: 'discount',
                      label: t('payment.totals.discount'),
                      value: formatMoney(payment.discountAmount),
                    },
                    {
                      key: 'advance',
                      label: t('payment.totals.advanceUsed'),
                      value: formatMoney(payment.advanceAdjusted),
                    },
                    {
                      key: 'settled',
                      label: t('payment.totals.settled'),
                      value: formatMoney(payment.settledAmount),
                      strong: true,
                    },
                  ]}
                />
              </div>
            </div>
          </DetailSection>
        )
      }
    />
  );
}
