import { FieldInput, formatDate, formatNumber, usePlaceholder } from '@erp/ui';
import { Form } from 'antd';
import { useTranslation } from 'react-i18next';
import { QUANTITY_DECIMALS_SHOWN } from '@/common/documents/documents';
import { textLine, type LineInfo } from '@/common/documents/line-fields';
import { useOnHand } from '@/common/documents/useOnHand';
import type { PayFrom } from '@/common/pay-from';
import { SalesLines } from '../../../components/SalesLines';
import { emptyLine, SHELF_LIFE_MAX, useSalesHeader } from '../../../sales-document';
import { BATCH_MAX, FROM_ORDER, PACK_MAX, SERIAL_MAX, WARRANTY_TEXT_MAX } from '../constants';
import type { DeliveryLine } from '../delivery-form';

export function DeliveryLines({ payFrom }: { payFrom: PayFrom }) {
  const { t } = useTranslation();
  const placeholder = usePlaceholder();
  const form = Form.useFormInstance();
  const header = useSalesHeader();
  const ordered = Form.useWatch('type', form) === FROM_ORDER;
  const warehouseId: string | undefined = Form.useWatch('warehouseId', form);
  const lines: DeliveryLine[] = Form.useWatch('lines', form) ?? [];
  const onHand = useOnHand(
    warehouseId,
    lines.flatMap((line) => line?.itemId ?? []),
  );
  payFrom.useClear();

  const count = (
    key: string,
    value: (line: DeliveryLine) => number | null | undefined,
  ): LineInfo<DeliveryLine> => ({
    key,
    title: t(`salesDelivery.lines.${key}`),
    view: (line) => {
      const quantity = value(line);
      return quantity === null || quantity === undefined
        ? '—'
        : formatNumber(quantity, QUANTITY_DECIMALS_SHOWN);
    },
  });

  const text = (
    key: Extract<keyof DeliveryLine, string>,
    label: string,
    maxLength: number,
    span?: number,
  ) => textLine<DeliveryLine>(key, label, placeholder('enter', label), maxLength, span);

  return (
    <SalesLines<DeliveryLine>
      locked={ordered}
      description={t(
        ordered ? 'salesDelivery.lines.orderDescription' : 'salesDelivery.lines.directDescription',
      )}
      newLine={emptyLine}
      header={header}
      info={[
        ...(ordered ? [count('remaining', (line) => line.remaining)] : []),
        count('stock', (line) => onHand(line.itemId)?.quantity),
      ]}
      fields={[
        text('batch', t('salesDelivery.lines.batch'), BATCH_MAX),
        text('itemSerial', t('salesDelivery.lines.serial'), SERIAL_MAX),
        text('packQuantity', t('salesDelivery.lines.pack'), PACK_MAX),
        text('shelfLife', t('sales.lines.shelfLife'), SHELF_LIFE_MAX),
        {
          key: 'warrantyExpiredDate',
          label: t('salesDelivery.lines.warrantyExpiry'),
          input: () => (
            <FieldInput
              dataType="date"
              placeholder={placeholder('select', t('salesDelivery.lines.warrantyExpiry'))}
            />
          ),
          view: (line) => (line.warrantyExpiredDate ? formatDate(line.warrantyExpiredDate) : '—'),
        },
        text('warrantyDescription', t('salesDelivery.lines.warrantyText'), WARRANTY_TEXT_MAX, 3),
      ]}
    />
  );
}
