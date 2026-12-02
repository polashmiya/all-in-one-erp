import { useApplyPricing } from '@erp/api-client';
import { useDebouncedValue } from '@erp/ui';
import { Form } from 'antd';
import { useContext, useEffect } from 'react';
import { LINES } from '@/common/documents/documents';
import { LineConfig } from '@/common/documents/line-fields';
import { applyPricing, isPaid } from '../auto-pricing';
import type { SalesLineValue } from '../sales-document';

type Sent = {
  date: string;
  customerId: number | null;
  priceTypeId: number | null;
  paymentTypeId: number | null;
  lines: { itemId: number; quantity: number; price: number | null }[];
};

export function useAutoPricing({
  dateField,
  enabled,
  freeItems,
  freeLine,
}: {
  dateField: string;
  enabled: boolean;
  freeItems: boolean;
  freeLine: () => SalesLineValue;
}) {
  const form = Form.useFormInstance();
  const feature = useContext(LineConfig)?.feature;
  const lines: SalesLineValue[] = Form.useWatch(LINES, form) ?? [];
  const date: string | undefined = Form.useWatch(dateField, form);
  const customerId: number | null = Form.useWatch('customerId', form) ?? null;
  const priceTypeId: number | null = Form.useWatch('priceTypeId', form) ?? null;
  const paymentTypeId: number | null = Form.useWatch('paymentTypeId', form) ?? null;
  const { mutateAsync } = useApplyPricing();

  const paid = lines.filter(isPaid).map((line) => ({
    itemId: line.itemId!,
    quantity: line.quantity ?? 0,
    price: line.priceManual ? (line.price ?? 0) : null,
  }));
  const request = useDebouncedValue(
    enabled && date && paid.length
      ? JSON.stringify({ date, customerId, priceTypeId, paymentTypeId, lines: paid } satisfies Sent)
      : '',
  );

  useEffect(() => {
    if (!request) return;
    const sent = JSON.parse(request) as Sent;
    mutateAsync({ data: { ...sent, feature } })
      .then((result) => {
        const current: SalesLineValue[] = form.getFieldValue(LINES) ?? [];
        const now = current.filter(isPaid).map((line) => line.itemId);
        if (now.join() !== sent.lines.map((line) => line.itemId).join()) return;
        const next = applyPricing(current, result, freeLine, freeItems);
        if (JSON.stringify(next) !== JSON.stringify(current)) form.setFieldValue(LINES, next);
      })
      .catch(() => undefined);
  }, [request, feature, freeItems, freeLine, mutateAsync, form]);
}
