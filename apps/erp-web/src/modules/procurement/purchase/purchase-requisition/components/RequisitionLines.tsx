import { formatMoney, formatNumber, MoneyInput, usePlaceholder } from '@erp/ui';
import { useTranslation } from 'react-i18next';
import { QUANTITY_DECIMALS_SHOWN } from '@/common/documents/documents';
import { LineEditor } from '@/common/documents/LineEditor';
import { remarksLine } from '@/common/documents/line-fields';
import { LINE_REMARKS_MAX } from '../constants';
import { emptyLine, lineAmount, type RequisitionLineValue } from '../requisition-form';

type Line = Partial<RequisitionLineValue>;

export function RequisitionLines() {
  const { t } = useTranslation();
  const placeholder = usePlaceholder();

  return (
    <LineEditor<Line>
      description={t('requisition.lines.description')}
      newLine={emptyLine}
      onPick={(option) => ({ rate: option.rate })}
      fields={[
        {
          key: 'rate',
          label: t('requisition.lines.rate'),
          align: 'end',
          inline: true,
          className: 'erp-lines__money',
          input: () => (
            <MoneyInput
              compact
              className="erp-w-full"
              placeholder={placeholder('enter', t('requisition.lines.rate'))}
            />
          ),
          view: (line) => formatMoney(line.rate),
        },
        remarksLine<Line>(
          t('requisition.lines.remarks'),
          t('requisition.lines.remarksPlaceholder'),
          LINE_REMARKS_MAX,
        ),
      ]}
      info={[
        {
          key: 'amount',
          title: t('requisition.lines.amount'),
          view: (line) => formatMoney(lineAmount(line)),
        },
      ]}
      totals={(lines) => [
        {
          key: 'quantity',
          label: t('document.lines.totalQuantity'),
          value: formatNumber(
            lines.reduce((sum, line) => sum + (line?.quantity ?? 0), 0),
            QUANTITY_DECIMALS_SHOWN,
          ),
        },
        {
          key: 'amount',
          label: t('requisition.col.amount'),
          value: formatMoney(lines.reduce((sum, line) => sum + lineAmount(line), 0)),
          strong: true,
        },
      ]}
    />
  );
}
