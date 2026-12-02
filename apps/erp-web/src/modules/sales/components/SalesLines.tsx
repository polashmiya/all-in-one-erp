import {
  formatMoney,
  formatNumber,
  MoneyInput,
  PercentInput,
  StatusTag,
  usePlaceholder,
  sizes,
} from '@erp/ui';
import { Form, InputNumber } from 'antd';
import { useTranslation } from 'react-i18next';
import { LINES, QUANTITY_DECIMALS_SHOWN, VAT_MAX } from '@/common/documents/documents';
import { LineEditor } from '@/common/documents/LineEditor';
import { textLine, type LineField, type LineInfo } from '@/common/documents/line-fields';
import type { LineTotal } from '@/common/documents/LineTotals';
import { salesPrices, salesTotals, type SalesHeader } from '../pricing';
import { DESCRIPTION_MAX, SD_MAX, WARRANTY_MAX, type SalesLineValue } from '../sales-document';
import { DiscountInput } from './DiscountInput';
import { useAutoPricing } from './useAutoPricing';
import './sales.css';

function LockedPrice({ line }: { line: SalesLineValue | undefined }) {
  const { t } = useTranslation();
  return line?.isOfferItem ? (
    <StatusTag tone="success">{t('sales.lines.freeItem')}</StatusTag>
  ) : (
    formatMoney(line?.price)
  );
}

export function SalesLines<L extends SalesLineValue>({
  description,
  header,
  newLine,
  fields = [],
  info = [],
  locked,
  warranty = true,
  settlement = [],
  priceDate,
  freeItems,
}: {
  description: string;
  header: SalesHeader;
  newLine: () => Partial<L>;
  fields?: LineField<L>[];
  info?: LineInfo<L>[];
  locked?: boolean;
  warranty?: boolean;
  settlement?: LineTotal[];
  priceDate?: string;
  freeItems?: boolean;
}) {
  const { t } = useTranslation();
  const placeholder = usePlaceholder();
  const form = Form.useFormInstance();
  const lines: L[] = Form.useWatch('lines', form) ?? [];
  const prices = salesPrices(lines, header);
  const listPrices = !!priceDate && !locked;
  useAutoPricing({
    dateField: priceDate ?? '',
    enabled: listPrices,
    freeItems: !!freeItems,
    freeLine: newLine as () => SalesLineValue,
  });

  const percent = (
    key: 'sdPercentage' | 'vatPercentage' | 'aitPercentage',
    label: string,
    max: number,
  ): LineField<L> => ({
    key,
    label,
    align: 'end',
    input: () => (
      <PercentInput
        max={max}
        disabled={locked}
        className="erp-w-full"
        placeholder={placeholder('enter', label)}
      />
    ),
  });

  const shared: LineField<L>[] = [
    {
      key: 'price',
      label: t('document.lines.price'),
      align: 'end',
      width: sizes.lineColumn.money,
      own: locked,
      input: (_path, line, index) =>
        locked ? (
          <LockedPrice line={line as L} />
        ) : (
          <MoneyInput
            compact
            disabled={line?.isOfferItem}
            className="erp-w-full"
            placeholder={placeholder('enter', t('document.lines.price'))}
            onChange={() => form.setFieldValue([LINES, index, 'priceManual'], true)}
          />
        ),
    },
    {
      key: 'discount',
      label: t('document.lines.discount'),
      align: 'end',
      width: sizes.lineColumn.discount,
      own: true,
      input: (path, line, index) =>
        line?.isOfferItem ? (
          '—'
        ) : locked || header.isGrossDiscount ? (
          formatMoney(prices[index]?.discount)
        ) : (
          <DiscountInput
            path={path}
            onEdit={() => form.setFieldValue([LINES, index, 'discountManual'], true)}
          />
        ),
    },
    percent('vatPercentage', t('document.lines.vat'), VAT_MAX),
    percent('sdPercentage', t('sales.lines.sd'), SD_MAX),
    percent('aitPercentage', t('sales.lines.ait'), VAT_MAX),
    ...(warranty
      ? [
          {
            key: 'warrantyInMonth',
            label: t('sales.lines.warranty'),
            align: 'end',
            input: () => (
              <InputNumber<number>
                min={0}
                max={WARRANTY_MAX}
                precision={0}
                controls={false}
                className="erp-w-full"
                placeholder={placeholder('enter', t('sales.lines.warranty'))}
              />
            ),
          } satisfies LineField<L>,
        ]
      : []),
    ...fields,
    textLine<L>(
      'itemDescription' as Extract<keyof L, string>,
      t('sales.lines.itemDescription'),
      t('sales.lines.descriptionPlaceholder'),
      DESCRIPTION_MAX,
      2,
    ),
  ];

  return (
    <LineEditor<L>
      saleable
      fixed={locked}
      description={description}
      newLine={newLine}
      onPick={(option) =>
        ({
          price: option.salesPrice,
          sdPercentage: option.sdPercentage,
          vatPercentage: option.salesVatPercentage,
        }) as Partial<L>
      }
      fields={shared}
      info={[
        ...info,
        ...(listPrices
          ? [
              {
                key: 'priceFrom',
                title: t('sales.lines.priceFrom'),
                view: (line: L) =>
                  [line.priceListName, line.ruleName].filter(Boolean).join(' · ') || '—',
              },
            ]
          : []),
        {
          key: 'amount',
          title: t('sales.lines.amount'),
          view: (_line, index) => formatMoney(prices[index]?.value),
        },
      ]}
      totals={(rows) => {
        const totals = salesTotals(rows, header);
        const money = (key: string, label: string, value: number) => ({
          key,
          label,
          value: formatMoney(value),
        });
        return [
          {
            key: 'quantity',
            label: t('document.lines.totalQuantity'),
            value: formatNumber(totals.quantity, QUANTITY_DECIMALS_SHOWN),
          },
          money('gross', t('sales.totals.gross'), totals.gross),
          money('discount', t('document.totals.discount'), totals.discount),
          money('sd', t('sales.totals.sd'), totals.sd),
          money('vat', t('document.totals.vat'), totals.vat),
          money('ait', t('sales.totals.ait'), totals.ait),
          money('charges', t('document.totals.charges'), totals.charges),
          ...(header.reductions === undefined
            ? []
            : [money('reductions', t('sales.totals.reductions'), totals.reductions)]),
          { ...money('total', t('sales.totals.total'), totals.total), strong: true },
          ...settlement,
        ];
      }}
    />
  );
}
