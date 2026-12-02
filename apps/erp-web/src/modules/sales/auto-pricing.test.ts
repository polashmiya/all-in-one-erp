import type { PricedLine, PricingResult } from '@erp/api-client';
import { applyPricing } from './auto-pricing';
import type { SalesLineValue } from './sales-document';

const priced = (price: number, discount = 0, ruleName: string | null = null): PricedLine => ({
  itemId: 0,
  price,
  source: 'item',
  priceListId: null,
  priceListName: null,
  priceListLineId: null,
  discount,
  orderDiscount: 0,
  ruleId: ruleName ? 1 : null,
  ruleName,
});

const result = (lines: PricedLine[], free: PricingResult['freeLines'] = []): PricingResult => ({
  lines,
  freeLines: free,
  orderRuleId: null,
  orderRuleName: null,
  orderDiscount: 0,
});

const freeLine = (): SalesLineValue => ({ discountType: 'percent' });

describe('applyPricing', () => {
  it('sets prices and rule discounts but keeps what the user typed', () => {
    const lines: SalesLineValue[] = [
      { itemId: 1, quantity: 2, price: 100 },
      { itemId: 2, quantity: 1, price: 70, priceManual: true, discountManual: true, discount: 5 },
    ];

    const next = applyPricing(
      lines,
      result([priced(90, 18, 'Dealer 10%'), priced(80, 9)]),
      freeLine,
      true,
    );

    expect(next[0]).toMatchObject({
      price: 90,
      discount: 18,
      discountType: 'amount',
      ruleName: 'Dealer 10%',
    });
    expect(next[1]).toMatchObject({ price: 70, discount: 5 });
  });

  it('puts free lines under their paid line and replaces old ones', () => {
    const lines: SalesLineValue[] = [
      { itemId: 1, quantity: 10, price: 100 },
      { itemId: 1, quantity: 1, price: 0, isOfferItem: true, autoFree: true },
      { itemId: 2, quantity: 1, price: 50 },
    ];
    const free = [
      {
        lineIndex: 1,
        itemId: 9,
        itemCode: 'GIFT',
        itemName: 'Gift',
        uomName: 'PCS',
        quantity: 2,
        ruleId: 3,
        ruleName: 'Buy one',
      },
    ];

    const next = applyPricing(lines, result([priced(100), priced(50)], free), freeLine, true);
    const without = applyPricing(lines, result([priced(100), priced(50)], free), freeLine, false);

    expect(next.map((line) => [line.itemId, line.quantity, !!line.isOfferItem])).toEqual([
      [1, 10, false],
      [2, 1, false],
      [9, 2, true],
    ]);
    expect(next[2]).toMatchObject({ price: 0, autoFree: true, ruleName: 'Buy one' });
    expect(without).toHaveLength(2);
  });

  it('clears a rule discount that no longer fits', () => {
    const lines: SalesLineValue[] = [
      { itemId: 1, quantity: 1, price: 100, discount: 10, discountType: 'amount', ruleName: 'Old' },
    ];

    const next = applyPricing(lines, result([priced(100)]), freeLine, true);

    expect(next[0]).toMatchObject({ discount: null, ruleName: null });
  });
});
