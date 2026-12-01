import { useTranslation } from 'react-i18next';
import { textLine } from '@/common/documents/line-fields';
import { PricedLines } from '../../../components/PricedLines';
import { SPECIFICATION_MAX } from '../constants';
import { emptyLine, type OrderLine } from '../order-form';

export function OrderLines() {
  const { t } = useTranslation();

  return (
    <PricedLines<OrderLine>
      description={t('order.lines.description')}
      newLine={emptyLine}
      onPick={(option) => ({ price: option.rate, vatPercentage: option.vatPercentage })}
      fields={[
        textLine<OrderLine>(
          'specification',
          t('order.lines.specification'),
          t('order.lines.specificationPlaceholder'),
          SPECIFICATION_MAX,
          2,
        ),
      ]}
    />
  );
}
