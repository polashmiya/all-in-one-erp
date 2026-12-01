import { formatNumber } from '@erp/ui';
import { useTranslation } from 'react-i18next';
import { PricedLines } from '../../../components/PricedLines';
import { QUANTITY_DECIMALS_SHOWN } from '@/common/documents/documents';
import { textLine } from '@/common/documents/line-fields';
import { BATCH_MAX } from '../constants';
import { emptyLine, type ReturnLine } from '../return-form';

export function ReturnLines() {
  const { t } = useTranslation();

  return (
    <PricedLines<ReturnLine>
      fixed
      headerCharges={false}
      description={t('return.lines.description')}
      newLine={emptyLine}
      onPick={() => ({})}
      fields={[
        textLine<ReturnLine>(
          'batch',
          t('return.lines.batch'),
          t('return.lines.batchPlaceholder'),
          BATCH_MAX,
        ),
      ]}
      info={[
        {
          key: 'remaining',
          title: t('return.lines.left'),
          view: (line) =>
            line.remaining == null ? '—' : formatNumber(line.remaining, QUANTITY_DECIMALS_SHOWN),
        },
      ]}
    />
  );
}
