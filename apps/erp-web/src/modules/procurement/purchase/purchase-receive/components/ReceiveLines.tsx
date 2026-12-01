import { formatNumber } from '@erp/ui';
import { useTranslation } from 'react-i18next';
import { PricedLines } from '../../../components/PricedLines';
import { QUANTITY_DECIMALS_SHOWN } from '@/common/documents/documents';
import { textLine } from '@/common/documents/line-fields';
import { BATCH_MAX } from '../constants';
import { emptyLine, type ReceiveLine } from '../receive-form';

export function ReceiveLines() {
  const { t } = useTranslation();

  return (
    <PricedLines<ReceiveLine>
      fixed
      description={t('receive.lines.description')}
      newLine={emptyLine}
      onPick={() => ({})}
      fields={[
        textLine<ReceiveLine>(
          'batch',
          t('receive.lines.batch'),
          t('receive.lines.batchPlaceholder'),
          BATCH_MAX,
        ),
      ]}
      info={[
        {
          key: 'remaining',
          title: t('receive.lines.left'),
          view: (line) =>
            line.remaining == null ? '—' : formatNumber(line.remaining, QUANTITY_DECIMALS_SHOWN),
        },
      ]}
    />
  );
}
