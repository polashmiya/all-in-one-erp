import type { DocumentItemOption } from '@erp/api-client';
import {
  formatMoney,
  formatNumber,
  formatPercent,
  MoneyInput,
  PercentInput,
  usePlaceholder,
} from '@erp/ui';
import { Form } from 'antd';
import { useTranslation } from 'react-i18next';
import { pricedTotals, priced, type PricedLine } from '../pricing';
import { LINE_AMOUNT, QUANTITY_DECIMALS_SHOWN, VAT_MAX } from '@/common/documents/documents';
import { LineEditor } from '@/common/documents/LineEditor';
import type { BaseLine, LineField, LineInfo } from '@/common/documents/line-fields';

export function PricedLines<L extends BaseLine & PricedLine>({
  description,
  newLine,
  onPick,
  fixed,
  headerCharges = true,
  fields = [],
  info = [],
}: {
  description: string;
  newLine: () => Partial<L>;
  onPick: (option: DocumentItemOption) => Partial<L>;
  fixed?: boolean;
  headerCharges?: boolean;
  fields?: LineField<L>[];
  info?: LineInfo<L>[];
}) {
  const { t } = useTranslation();
  const placeholder = usePlaceholder();
  const form = Form.useFormInstance();
  const vatInclusive = !!Form.useWatch('isVatInclusive', form);
  const headerDiscount: number = Form.useWatch('headerDiscount', form) ?? 0;
  const charges =
    (Form.useWatch('deliveryCharge', form) ?? 0) +
    (Form.useWatch('laborCharge', form) ?? 0) +
    (Form.useWatch('otherCharge', form) ?? 0);

  const money = (key: 'price' | 'discount'): LineField<L> => ({
    key,
    label: t(`document.lines.${key}`),
    align: 'end',
    inline: true,
    className: 'erp-lines__money',
    input: () => (
      <MoneyInput
        compact
        className="erp-w-full"
        placeholder={placeholder('enter', t(`document.lines.${key}`))}
      />
    ),
    view: (line) => formatMoney(line[key]),
  });

  return (
    <LineEditor<L>
      description={description}
      newLine={newLine}
      onPick={onPick}
      fixed={fixed}
      fields={[
        money('price'),
        money('discount'),
        {
          key: 'vatPercentage',
          label: t('document.lines.vat'),
          align: 'end',
          input: () => (
            <PercentInput
              max={VAT_MAX}
              className="erp-w-full"
              placeholder={placeholder('enter', t('document.lines.vat'))}
            />
          ),
          view: (line) => formatPercent(line.vatPercentage),
        },
        ...fields,
      ]}
      info={[
        ...info,
        {
          key: LINE_AMOUNT,
          title: t('document.lines.net'),
          view: (line) => formatMoney(priced(line, vatInclusive).net),
        },
      ]}
      totals={(lines) => {
        const totals = pricedTotals(lines, {
          isVatInclusive: vatInclusive,
          headerDiscount,
          charges,
        });
        return [
          {
            key: 'quantity',
            label: t('document.lines.totalQuantity'),
            value: formatNumber(totals.quantity, QUANTITY_DECIMALS_SHOWN),
          },
          { key: 'vat', label: t('document.totals.vat'), value: formatMoney(totals.vat) },
          {
            key: 'items',
            label: t('document.totals.items'),
            value: formatMoney(totals.itemTotal),
          },
          ...(headerCharges
            ? [
                {
                  key: 'discount',
                  label: t('document.totals.discount'),
                  value: formatMoney(headerDiscount),
                },
                {
                  key: 'charges',
                  label: t('document.totals.charges'),
                  value: formatMoney(charges),
                },
              ]
            : []),
          {
            key: 'net',
            label: t('document.totals.net'),
            value: formatMoney(totals.net),
            strong: true,
          },
        ];
      }}
    />
  );
}
