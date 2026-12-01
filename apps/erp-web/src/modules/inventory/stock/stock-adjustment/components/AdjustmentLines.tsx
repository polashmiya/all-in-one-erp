import { formatMoney, formatNumber, MoneyInput, usePlaceholder } from '@erp/ui';
import { Form } from 'antd';
import { useTranslation } from 'react-i18next';
import { LINE_AMOUNT, QUANTITY_DECIMALS_SHOWN } from '@/common/documents/documents';
import { LineEditor } from '@/common/documents/LineEditor';
import { remarksLine, type LineField } from '@/common/documents/line-fields';
import { useOnHand } from '@/common/documents/useOnHand';
import { emptyLine, lineAmount, type AdjustmentLine } from '../adjustment-form';
import { LINE_REMARKS_MAX, STOCK_OUT } from '../constants';

export function AdjustmentLines() {
  const { t } = useTranslation();
  const placeholder = usePlaceholder();
  const form = Form.useFormInstance();
  const out = Form.useWatch('type', form) === STOCK_OUT;
  const warehouseId: string | undefined = Form.useWatch('warehouseId', form);
  const lines: AdjustmentLine[] = Form.useWatch('lines', form) ?? [];
  const onHand = useOnHand(
    warehouseId,
    lines.flatMap((line) => line?.itemId ?? []),
  );
  const costOf = (line?: Partial<AdjustmentLine>) =>
    out ? (onHand(line?.itemId)?.cost ?? 0) : undefined;

  const rate: LineField<AdjustmentLine> = {
    key: 'rate',
    label: t('adjustment.lines.rate'),
    align: 'end',
    inline: !out,
    own: out,
    className: 'erp-lines__money',
    input: (_path, line) =>
      out ? (
        formatMoney(costOf(line))
      ) : (
        <MoneyInput
          compact
          className="erp-w-full"
          placeholder={placeholder('enter', t('adjustment.lines.rate'))}
        />
      ),
    view: (line) => formatMoney(out ? costOf(line) : line.rate),
  };

  return (
    <LineEditor<AdjustmentLine>
      description={t(out ? 'adjustment.lines.outDescription' : 'adjustment.lines.inDescription')}
      newLine={emptyLine}
      onPick={(option) => ({ rate: option.rate })}
      fields={[
        rate,
        remarksLine<AdjustmentLine>(
          t('adjustment.lines.remarks'),
          t('adjustment.lines.remarksPlaceholder'),
          LINE_REMARKS_MAX,
        ),
      ]}
      info={[
        {
          key: 'onHand',
          title: t('adjustment.lines.onHand'),
          view: (line) => {
            const stock = onHand(line.itemId);
            return stock ? formatNumber(stock.quantity, QUANTITY_DECIMALS_SHOWN) : '—';
          },
        },
        {
          key: LINE_AMOUNT,
          title: t('adjustment.lines.amount'),
          view: (line) => formatMoney(lineAmount(line, costOf(line))),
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
        },
        {
          key: 'amount',
          label: t('adjustment.totals.amount'),
          value: formatMoney(all.reduce((sum, line) => sum + lineAmount(line, costOf(line)), 0)),
          strong: true,
        },
      ]}
    />
  );
}
