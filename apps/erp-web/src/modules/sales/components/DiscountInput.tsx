import { currencySymbol, usePlaceholder } from '@erp/ui';
import { Form, InputNumber, Select, Space } from 'antd';
import { useTranslation } from 'react-i18next';
import type { LinePath } from '@/common/documents/line-fields';
import type { DiscountType } from '../pricing';

export function DiscountInput({ path, onEdit }: { path: LinePath; onEdit?: () => void }) {
  const { t } = useTranslation();
  const placeholder = usePlaceholder();
  const options: { value: DiscountType; label: string }[] = [
    { value: 'percent', label: '%' },
    { value: 'amount', label: currencySymbol() },
    { value: 'unit', label: t('sales.lines.perUnit', { symbol: currencySymbol() }) },
  ];

  return (
    <Space.Compact className="erp-w-full">
      <Form.Item name={path('discount')} noStyle>
        <InputNumber<number>
          min={0}
          precision={2}
          onChange={onEdit}
          controls={false}
          className="erp-w-full"
          placeholder={placeholder('enter', t('document.lines.discount'))}
        />
      </Form.Item>
      <Form.Item name={path('discountType')} noStyle>
        <Select<DiscountType>
          className="erp-sales__discount-type"
          aria-label={t('sales.lines.discountType')}
          options={options}
          popupMatchSelectWidth={false}
          onChange={onEdit}
        />
      </Form.Item>
    </Space.Compact>
  );
}
