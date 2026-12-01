import type { StructureOption } from '@erp/api-client';
import { formatNumber } from '@erp/ui';
import { Form } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { QUANTITY_DECIMALS_SHOWN } from '@/common/documents/documents';
import { LineEditor } from '@/common/documents/LineEditor';
import { remarksLine } from '@/common/documents/line-fields';
import { useOnHand } from '@/common/documents/useOnHand';
import { LINE_REMARKS_MAX, TRANSFER_SIDES } from '../constants';
import { emptyLine, type TransferLine, type TransferValues } from '../transfer-form';

export function TransferLines({ warehouses }: { warehouses?: StructureOption[] }) {
  const { t } = useTranslation();
  const form = Form.useFormInstance();
  const chosen = Form.useWatch((values: Partial<TransferValues>) => values, form);

  useEffect(() => {
    for (const side of TRANSFER_SIDES) {
      const office = chosen?.[side.office];
      const warehouse = warehouses?.find((w) => w.id === chosen?.[side.warehouse]);
      if (office && warehouse && warehouse.officeId !== office) {
        form.setFieldValue(side.warehouse, undefined);
      }
    }
  }, [chosen, warehouses, form]);

  const warehouseId: string | undefined = Form.useWatch('fromWarehouseId', form);
  const lines: TransferLine[] = Form.useWatch('lines', form) ?? [];
  const onHand = useOnHand(
    warehouseId,
    lines.flatMap((line) => line?.itemId ?? []),
  );

  return (
    <LineEditor<TransferLine>
      description={t('transfer.lines.description')}
      newLine={emptyLine}
      onPick={() => ({})}
      fields={[
        remarksLine<TransferLine>(
          t('transfer.lines.remarks'),
          t('transfer.lines.remarksPlaceholder'),
          LINE_REMARKS_MAX,
        ),
      ]}
      info={[
        {
          key: 'onHand',
          title: t('transfer.lines.onHand'),
          view: (line) => {
            const stock = onHand(line.itemId);
            return stock ? formatNumber(stock.quantity, QUANTITY_DECIMALS_SHOWN) : '—';
          },
        },
      ]}
      totals={(all) => [
        {
          key: 'quantity',
          label: t('document.lines.totalQuantity'),
          value: formatNumber(
            all.reduce((sum, line) => sum + (line?.quantity ?? 0), 0),
            QUANTITY_DECIMALS_SHOWN,
          ),
          strong: true,
        },
      ]}
    />
  );
}
