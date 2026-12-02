import { formatNumber, MoneyInput, sizes, usePlaceholder } from '@erp/ui';
import { useTranslation } from 'react-i18next';
import { LineEditor } from '@/common/documents/LineEditor';
import { emptyLine, type PriceListLineValue } from '../price-list-form';

export function PriceListLines() {
  const { t } = useTranslation();
  const placeholder = usePlaceholder();

  return (
    <LineEditor<PriceListLineValue>
      saleable
      repeat
      description={t('priceList.lines.description')}
      newLine={emptyLine}
      onPick={(option) => ({ price: option.salesPrice })}
      fields={[
        {
          key: 'price',
          label: t('priceList.lines.price'),
          align: 'end',
          width: sizes.lineColumn.money,
          input: () => (
            <MoneyInput
              compact
              className="erp-w-full"
              placeholder={placeholder('enter', t('priceList.lines.price'))}
            />
          ),
        },
      ]}
      totals={(lines) => [
        {
          key: 'items',
          label: t('priceList.col.items'),
          value: formatNumber(new Set(lines.map((line) => line?.itemId)).size, 0),
          strong: true,
        },
      ]}
    />
  );
}
