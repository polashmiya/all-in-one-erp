import { useApplyPricing } from '@erp/api-client';
import { useDebouncedValue } from '@erp/ui';
import { Form } from 'antd';
import { useEffect } from 'react';
import { LINES } from '@/common/documents/documents';
import type { SalesLineValue } from '../sales-document';

type Asked = { index: number; itemId: number; quantity: number };

export function useListPrices(dateField: string, enabled: boolean) {
  const form = Form.useFormInstance();
  const lines: SalesLineValue[] = Form.useWatch(LINES, form) ?? [];
  const date: string | undefined = Form.useWatch(dateField, form);
  const customerId: number | null = Form.useWatch('customerId', form) ?? null;
  const priceTypeId: number | null = Form.useWatch('priceTypeId', form) ?? null;
  const { mutateAsync } = useApplyPricing();

  const asked: Asked[] = lines.flatMap((line, index) =>
    line?.itemId && !line.priceManual && !line.isOfferItem
      ? [{ index, itemId: line.itemId, quantity: line.quantity ?? 0 }]
      : [],
  );
  const request = useDebouncedValue(
    enabled && date && asked.length ? JSON.stringify({ date, customerId, priceTypeId, asked }) : '',
  );

  useEffect(() => {
    if (!request) return;
    const sent = JSON.parse(request) as {
      date: string;
      customerId: number | null;
      priceTypeId: number | null;
      asked: Asked[];
    };
    mutateAsync({
      data: {
        date: sent.date,
        customerId: sent.customerId,
        priceTypeId: sent.priceTypeId,
        lines: sent.asked.map(({ itemId, quantity }) => ({ itemId, quantity })),
      },
    })
      .then((priced) =>
        priced.forEach((line, n) => {
          const { index, itemId } = sent.asked[n]!;
          const path = [LINES, index];
          if (form.getFieldValue([...path, 'itemId']) !== itemId) return;
          if (form.getFieldValue([...path, 'priceManual'])) return;
          form.setFieldValue([...path, 'price'], line.price);
          form.setFieldValue([...path, 'priceListName'], line.priceListName ?? null);
        }),
      )
      .catch(() => undefined);
  }, [request, mutateAsync, form]);
}
