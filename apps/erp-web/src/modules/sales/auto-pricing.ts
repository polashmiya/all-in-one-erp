import type { PricingResult } from '@erp/api-client';
import type { SalesLineValue } from './sales-document';

export const isPaid = (line?: SalesLineValue) => !!line?.itemId && !line.isOfferItem;

export function applyPricing(
  lines: SalesLineValue[],
  result: PricingResult,
  freeLine: () => SalesLineValue,
  freeItems: boolean,
): SalesLineValue[] {
  const paid = lines.filter((line) => !line?.autoFree);
  let n = -1;
  return paid.flatMap((line) => {
    if (!isPaid(line)) return [line];
    n += 1;
    const priced = result.lines[n];
    if (!priced) return [line];
    const discount = priced.discount + priced.orderDiscount;
    const next: SalesLineValue = {
      ...line,
      ...(!line.priceManual && { price: priced.price, priceListName: priced.priceListName }),
      ...(!line.discountManual &&
        (discount > 0 || line.ruleName) && {
          discount: discount > 0 ? discount : null,
          discountType: 'amount',
          ruleName: priced.ruleName,
        }),
    };
    const free = freeItems
      ? result.freeLines
          .filter((f) => f.lineIndex === n)
          .map((f) => ({
            ...freeLine(),
            itemId: f.itemId,
            itemCode: f.itemCode,
            itemName: f.itemName,
            uomName: f.uomName,
            quantity: f.quantity,
            price: 0,
            isOfferItem: true,
            autoFree: true,
            priceManual: true,
            discountManual: true,
            ruleName: f.ruleName,
          }))
      : [];
    return [next, ...free];
  });
}
