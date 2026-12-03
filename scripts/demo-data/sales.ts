import type {
  ConfirmDeliveryRequest,
  CustomerReceivable,
  DeliveryOrderOption,
  OrderQuotationOption,
  ReturnDeliveryOption,
  SaveSalesCollectionRequest,
  SaveSalesDeliveryLine,
  SaveSalesDeliveryRequest,
  SaveSalesOrderRequest,
  SaveSalesQuotationRequest,
  SaveSalesReturnRequest,
} from '../../packages/api-client/src/generated/model/index.ts';
import { after, all, daysAgo, ensure, pendingTail, pick, round, spread, submit } from './api.ts';
import { byId, dates, type Context } from './context.ts';
import { paymentMethod } from './procurement.ts';
import { lookup, lookupByCode } from './setup.ts';

const base = '/sales';

export async function seedSales(context: Context) {
  await quotations(context);
  await orders(context);
  await deliveries(context);
  await returns(context);
  await collections(context);
}

const lineDefaults = {
  itemDescription: null,
  discountPercentage: null,
  discountAmount: null,
  isAmountWiseDiscount: false,
  isDiscountPerQuantity: false,
  sdPercentage: null,
  aitPercentage: null,
  warrantyInMonth: null,
};

async function quotations({ api, items, customers, office }: Context) {
  const path = `${base}/sales-quotations`;
  await ensure(api, 'Sales quotations', path, 30, async (index) => {
    const quotationDate = spread(index, 30, 150, 9);
    const customer = pick(customers, index);
    const body: SaveSalesQuotationRequest = {
      code: null,
      quotationTypeId: await lookup(api, 'quotation-type', index),
      version: null,
      versionDate: null,
      quotationDate,
      validityDate: daysAgo(-30),
      customerId: customer.id,
      officeId: office,
      salesForceId: null,
      reference: null,
      billingContactPerson: null,
      billingPhoneNo: null,
      billingAddress: null,
      shippingContactPerson: null,
      shippingAddressId: null,
      shippingAddressName: null,
      isVatInclusive: false,
      isGrossDiscount: false,
      discountPercentage: index % 5 === 0 ? 2 : null,
      discountAmount: null,
      deliveryCharge: null,
      extraCharge: null,
      subjects: `Quotation for ${customer.name}`,
      bodyNarration: null,
      footerNarration: null,
      narration: null,
      lines: [0, 1, 2].slice(0, 2 + (index % 2)).map((k) => {
        const item = pick(items, index * 2 + k + 1);
        return {
          ...lineDefaults,
          itemId: item.id,
          quantity: 10 + ((index * 3 + k * 7) % 6) * 5,
          price: item.salesPrice,
          vatPercentage: 5,
          deliveryDate: null,
        };
      }),
    };
    await submit(api, path, body, index, 30);
  });
}

const documentDefaults = {
  code: null,
  salesForceId: null,
  projectName: null,
  referredByPartnerId: null,
  customerPo: null,
  customerPoDate: null,
  paymentMethodId: null,
  bankAccountId: null,
  instrumentNo: null,
  instrumentDate: null,
  shippingContactPerson: null,
  shippingAddressId: null,
  shippingAddressName: null,
  isGrossDiscount: false,
  headerDiscountPercentage: null,
  headerDiscount: null,
  specialDiscountAmount: null,
  othersCost: null,
  otherChargeAccountId: null,
  extraCharge: null,
  extraChargeAccountId: null,
  deductionLabel: null,
  deductionValue: null,
  freeTypeId: null,
  currencyId: null,
  exchangeRate: null,
  isAdvanceAdjust: false,
  remarks: null,
};

async function orders({ api, warehouses, customers }: Context) {
  const path = `${base}/sales-orders`;
  const quotationDates = await dates(api, `${base}/sales-quotations`, 'quotationDate');
  const credit = await lookupByCode(api, 'payment-type', 'CREDIT');
  await ensure(api, 'Sales orders', path, 28, async (index) => {
    const used = new Set(
      (await all<{ salesQuotationId: number | null }>(api, path)).map((r) => r.salesQuotationId),
    );
    const source = (await api.get<OrderQuotationOption[]>(`${path}/quotations`))
      .filter((q) => q.isActive && !used.has(q.id))
      .sort(byId)[0];
    if (!source) return false;
    const orderDate = after(quotationDates.get(source.id)!, 1);
    const customer = customers.find((c) => c.id === source.customerId);
    const body: SaveSalesOrderRequest = {
      ...documentDefaults,
      orderDate,
      deliveryDate: after(orderDate, 3),
      customerId: source.customerId,
      officeId: source.officeId,
      warehouseId: warehouses[0]!.id,
      priceTypeId: null,
      customerPo: `PO/${customer?.name.split(' ')[0]?.toUpperCase() ?? 'CUS'}/${300 + index}`,
      customerPoDate: orderDate,
      paymentTypeId: index % 6 === 0 ? await lookupByCode(api, 'payment-type', 'CASH') : credit,
      paymentTermDays: pick([7, 15, 30], index),
      isVatInclusive: source.isVatInclusive,
      isGrossDiscount: source.isGrossDiscount,
      headerDiscountPercentage: source.headerDiscountPercentage || null,
      headerDiscount: source.headerDiscount || null,
      salesQuotationId: source.id,
      advanceAmount: null,
      dueLimit: null,
      customerPoAmount: null,
      customerPoRefAmount: null,
      salesTermId: null,
      dmsInvoice: null,
      isForeign: false,
      lcTypeId: null,
      lcNo: null,
      paymentTermsId: null,
      isAllowPartialShipment: true,
      isAllowTransitShipment: false,
      review: null,
      lines: source.lines.map((l) => ({
        itemId: l.itemId,
        itemDescription: l.itemDescription,
        quantity: l.quantity,
        price: l.price,
        discountPercentage: l.discountPercentage || null,
        discountAmount: l.discountAmount || null,
        isAmountWiseDiscount: l.isAmountWiseDiscount,
        isDiscountPerQuantity: l.isDiscountPerQuantity,
        sdPercentage: l.sdPercentage || null,
        vatPercentage: l.vatPercentage,
        aitPercentage: l.aitPercentage || null,
        warrantyInMonth: l.warrantyInMonth || null,
        isOfferItem: false,
        shelfLife: null,
        demandQuantity: null,
        fobRate: null,
        freightRate: null,
      })),
    };
    await submit(api, path, body, index, 28);
  });
}

const deliveryDefaults = {
  ...documentDefaults,
  phone: null,
  billNo: null,
  refInvoice: null,
  anonymousAddress: null,
  narration: null,
  courierOrEmployeeId: null,
  submissionDate: null,
  alternativeDeliveryDate: null,
  advanceBalanceAdjust: null,
  receiveAmount: null,
  interestRate: null,
  totalNoOfInstallment: null,
  installmentStartDate: null,
  installmentTypeId: null,
  commissionPercentage: null,
  isExportSales: false,
};

const deliveryLine = (
  line: Partial<SaveSalesDeliveryLine> & Pick<SaveSalesDeliveryLine, 'itemId' | 'quantity'>,
): SaveSalesDeliveryLine => ({
  ...lineDefaults,
  orderLineId: null,
  price: null,
  vatPercentage: null,
  isOfferItem: false,
  shelfLife: null,
  batch: null,
  itemSerial: null,
  packQuantity: null,
  warrantyDescription: null,
  warrantyExpiredDate: null,
  ...line,
});

async function deliveries(context: Context) {
  const { api, items, customers, warehouses, office } = context;
  const path = `${base}/sales-deliveries`;
  const target = 30;
  const direct = 8;
  const credit = await lookupByCode(api, 'payment-type', 'CREDIT');
  await ensure(api, 'Sales deliveries', path, target, async (index) => {
    const source =
      index >= direct
        ? (await api.get<DeliveryOrderOption[]>(`${path}/orders`))
            .filter((o) => o.isActive && o.lines.some((l) => l.remaining > 0))
            .sort(byId)[0]
        : undefined;
    let body: SaveSalesDeliveryRequest;
    if (source) {
      const deliveryDate = after(source.orderDate, 2);
      body = {
        ...deliveryDefaults,
        type: 'order',
        orderId: source.id,
        orderDate: source.orderDate,
        deliveryDate,
        customerId: source.customerId,
        officeId: source.officeId,
        warehouseId: source.warehouseId,
        priceTypeId: source.priceTypeId,
        customerPo: source.customerPo,
        customerPoDate: source.customerPoDate,
        paymentTypeId: source.paymentTypeId,
        paymentTermDays: source.paymentTermDays,
        isVatInclusive: source.isVatInclusive,
        challanNo: `DC-${6100 + index}`,
        vatChallanNo: `MUSHAK-6.3-S${7200 + index}`,
        deliveryMethodId: await lookup(api, 'delivery-method', index),
        lines: source.lines
          .filter((l) => l.remaining > 0)
          .map((l) =>
            deliveryLine({
              orderLineId: l.orderLineId,
              itemId: l.itemId,
              quantity: l.remaining,
              price: l.price,
              discountAmount: l.discountPerUnit || null,
              isAmountWiseDiscount: l.discountPerUnit > 0,
              isDiscountPerQuantity: l.discountPerUnit > 0,
              vatPercentage: l.vatPercentage,
            }),
          ),
      };
    } else {
      const deliveryDate = spread(index, direct, 24, 0);
      body = {
        ...deliveryDefaults,
        type: 'direct',
        orderId: null,
        orderDate: deliveryDate,
        deliveryDate,
        customerId: pick(customers, index + 5).id,
        officeId: office,
        warehouseId: warehouses[0]!.id,
        priceTypeId: null,
        paymentTypeId: credit,
        paymentTermDays: 15,
        isVatInclusive: false,
        challanNo: `DC-${6100 + index}`,
        vatChallanNo: null,
        deliveryMethodId: await lookup(api, 'delivery-method'),
        lines: [0, 1].map((k) => {
          const item = pick(items, index * 5 + k);
          return deliveryLine({
            itemId: item.id,
            quantity: 5 + k * 5,
            price: item.salesPrice,
            vatPercentage: 5,
          });
        }),
      };
    }
    const id = await submit(api, path, body, index, target);
    if (index < target - pendingTail - 3) {
      const confirm: ConfirmDeliveryRequest = {
        actualDeliveryDate: body.deliveryDate,
        collectedById: null,
        grnNo: null,
        grnDate: null,
        grnAmount: null,
        grnCollectionDate: null,
        remarks: null,
      };
      await api.post(`${path}/${id}/confirm`, confirm);
    }
  });
}

async function returns({ api, items, customers, warehouses, office }: Context) {
  const path = `${base}/sales-returns`;
  const target = 22;
  await ensure(api, 'Sales returns', path, target, async (index) => {
    const used = new Set(
      (await all<{ deliveryId: number | null }>(api, path)).map((r) => r.deliveryId),
    );
    const source =
      index < target - 2
        ? (await api.get<ReturnDeliveryOption[]>(`${path}/deliveries`))
            .filter((d) => d.isActive && !used.has(d.id) && d.lines.some((l) => l.remaining > 0))
            .sort(byId)[0]
        : undefined;
    const line = source?.lines.find((l) => l.remaining > 0);
    const fallback = pick(items, index);
    const body: SaveSalesReturnRequest = {
      code: null,
      source: source ? 'delivery' : 'withoutReference',
      returnDate: source ? after(source.deliveryDate, 4) : daysAgo(3 - (index % 3)),
      deliveryId: source?.id ?? null,
      customerId: source?.customerId ?? pick(customers, index).id,
      warehouseId: source?.warehouseId ?? warehouses[0]!.id,
      officeId: source?.officeId ?? office,
      salesForceId: source?.salesForceId ?? null,
      phone: null,
      returnTypeId: await lookup(api, 'sales-return-type'),
      returnReasonId: await lookup(api, 'sales-return-reason', index),
      receivedById: null,
      returnRequestNo: null,
      returnRefNo: null,
      returnRefDate: null,
      returnRefAmount: null,
      creditNoteNo: `CN-${4400 + index}`,
      creditNoteDate: null,
      challanNo: null,
      vatChallanNo: null,
      deliveryMethodId: null,
      pickupAddress: null,
      isExchange: false,
      isVatInclusive: source?.isVatInclusive ?? false,
      chargeRefundAmount: null,
      deductionLabel: null,
      deductionValue: null,
      refundAmount: null,
      paymentMethodId: null,
      bankAccountId: null,
      instrumentNo: null,
      instrumentDate: null,
      remarks: null,
      narration: null,
      lines: [
        {
          ...lineDefaults,
          deliveryLineId: line?.deliveryLineId ?? null,
          itemId: line?.itemId ?? fallback.id,
          quantity: line ? Math.max(1, Math.round(line.remaining * 0.1)) : 2,
          price: line?.price ?? fallback.salesPrice,
          discountAmount: line?.discountPerUnit || null,
          isAmountWiseDiscount: (line?.discountPerUnit ?? 0) > 0,
          isDiscountPerQuantity: (line?.discountPerUnit ?? 0) > 0,
          vatPercentage: line?.vatPercentage ?? 5,
          isOfferItem: false,
          shelfLife: null,
          costPrice: line ? null : fallback.rate,
          isDamaged: index % 4 === 0,
          batch: line?.batch ?? null,
          itemSerial: null,
          remarks: null,
        },
      ],
    };
    await submit(api, path, body, index, target);
  });
}

async function collections(context: Context) {
  const { api, office } = context;
  const path = `${base}/sales-collections`;
  type Delivery = { id: number; customerId: number; deliveryDate: string; status: string };
  const delivered = (await all<Delivery>(api, `${base}/sales-deliveries`))
    .filter((d) => d.status === 'approved')
    .filter((_, position) => position % 5 !== 2);
  await ensure(api, 'Sales collections', path, 22, async (index) => {
    for (const delivery of delivered) {
      const receivable = await api.get<CustomerReceivable>(
        `${path}/bills?customerId=${delivery.customerId}`,
      );
      const bill = receivable.bills.find(
        (b) => b.id === delivery.id && b.due > 0 && b.collected === 0,
      );
      if (!bill) continue;
      const share = index % 3 === 2 ? 0.6 : 1;
      const { methodId, bankId } = await paymentMethod(context, index + 1);
      const collectionDate = after(delivery.deliveryDate, 6 + (index % 9));
      const body: SaveSalesCollectionRequest = {
        code: null,
        collectionDate,
        customerId: delivery.customerId,
        isAdvance: false,
        advanceAmount: null,
        officeId: office,
        collectedById: null,
        moneyReceiptNo: `MR-${9300 + index}`,
        referenceNo: null,
        paymentMethodId: methodId,
        bankAccountId: bankId,
        customerBankName: null,
        customerBankBranch: null,
        instrumentTypeId: null,
        instrumentNo: bankId ? `CHQ${880200 + index}` : null,
        instrumentDate: bankId ? collectionDate : null,
        depositDate: null,
        transactionNo: null,
        vdsCertificateNo: null,
        vdsCertificateDate: null,
        aitCertificateNo: null,
        aitCertificateDate: null,
        currencyId: null,
        exchangeRate: null,
        remarks: null,
        narration: null,
        lines: [
          {
            deliveryId: bill.id,
            collectionAmount: round(bill.due * share),
            vds: null,
            ait: null,
            discountAmount: null,
            expenseAmount: null,
            advanceAdjusted: null,
            remarks: null,
          },
        ],
      };
      return submit(api, path, body, index, 22);
    }
    return false;
  });
}
