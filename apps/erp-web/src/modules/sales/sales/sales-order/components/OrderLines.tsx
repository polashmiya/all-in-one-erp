import { formatMoney, MoneyInput, usePlaceholder } from '@erp/ui';
import { Form, InputNumber } from 'antd';
import { useTranslation } from 'react-i18next';
import { textLine, type LineField } from '@/common/documents/line-fields';
import type { PayFrom } from '@/common/pay-from';
import { SalesLines } from '../../../components/SalesLines';
import { emptyLine, SHELF_LIFE_MAX, useSalesHeader } from '../../../sales-document';
import type { OrderLine } from '../order-form';

export function OrderLines({ payFrom }: { payFrom: PayFrom }) {
  const { t } = useTranslation();
  const placeholder = usePlaceholder();
  const form = Form.useFormInstance();
  const header = useSalesHeader();
  const foreign = !!Form.useWatch('isForeign', form);
  payFrom.useClear();

  const rate = (key: 'fobRate' | 'freightRate', label: string): LineField<OrderLine> => ({
    key,
    label,
    align: 'end',
    input: () => (
      <MoneyInput compact className="erp-w-full" placeholder={placeholder('enter', label)} />
    ),
    view: (line) => formatMoney(line[key]),
  });

  return (
    <SalesLines<OrderLine>
      description={t('salesOrder.lines.description')}
      newLine={emptyLine}
      header={header}
      fields={[
        textLine<OrderLine>(
          'shelfLife',
          t('sales.lines.shelfLife'),
          placeholder('enter', t('sales.lines.shelfLife')),
          SHELF_LIFE_MAX,
        ),
        {
          key: 'demandQuantity',
          label: t('salesOrder.lines.demand'),
          align: 'end',
          input: () => (
            <InputNumber<number>
              min={0}
              controls={false}
              className="erp-w-full"
              placeholder={placeholder('enter', t('salesOrder.lines.demand'))}
            />
          ),
          view: (line) => line.demandQuantity ?? '—',
        },
        ...(foreign
          ? [
              rate('fobRate', t('salesOrder.lines.fob')),
              rate('freightRate', t('salesOrder.lines.freight')),
            ]
          : []),
      ]}
    />
  );
}
