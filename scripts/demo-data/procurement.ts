import type {
  OrderRequisitionOption,
  PendingTax,
  ReceiveOrderOption,
  ReturnReceiveOption,
  SavePurchaseOrderRequest,
  SavePurchasePaymentRequest,
  SavePurchaseReceiveRequest,
  SavePurchaseReturnRequest,
  SaveRequisitionRequest,
  SaveTaxDepositRequest,
  SupplierPayable,
} from '../../packages/api-client/src/generated/model/index.ts';
import { after, all, ensure, pick, round, spread, submit } from './api.ts';
import { byId, dates, type Context } from './context.ts';
import { lookup, lookupByCode } from './setup.ts';

const base = '/procurement';

export async function seedProcurement(context: Context) {
  await requisitions(context);
  await orders(context);
  await receives(context);
  await returns(context);
  await payments(context);
  await taxDeposits(context);
}

async function requisitions({ api, items, warehouses }: Context) {
  const path = `${base}/purchase-requisitions`;
  await ensure(api, 'Purchase requisitions', path, 30, async (index) => {
    const requestDate = spread(index, 30, 175, 35);
    const body: SaveRequisitionRequest = {
      code: null,
      requestDate,
      dueDate: after(requestDate, 10),
      warehouseId: warehouses[0]!.id,
      requestTypeId: await lookup(api, 'requisition-type', index),
      purchaseMethodId: await lookup(api, 'purchase-method'),
      itemTypeId: null,
      departmentId: null,
      sectionId: null,
      employeeId: null,
      buyerId: null,
      projectName: null,
      remarks: index % 4 === 0 ? 'Monthly replenishment' : null,
      lines: [0, 1, 2].map((k) => {
        const item = pick(items, index * 3 + k);
        return {
          itemId: item.id,
          quantity: 100 + ((index * 7 + k * 13) % 5) * 50,
          rate: item.rate,
          remarks: null,
        };
      }),
    };
    await submit(api, path, body, index, 30);
  });
}

async function orders({ api, suppliers }: Context) {
  const path = `${base}/purchase-orders`;
  const credit = await lookupByCode(api, 'payment-type', 'CREDIT');
  await ensure(api, 'Purchase orders', path, 28, async (index) => {
    const used = new Set(
      (await all<{ requisitionCode: string | null }>(api, path)).map((r) => r.requisitionCode),
    );
    const source = (await api.get<OrderRequisitionOption[]>(`${path}/requisitions`))
      .filter((r) => r.isActive && !used.has(r.code) && r.lines.some((l) => l.quantity > 0))
      .sort(byId)[0];
    if (!source) return false;
    const orderDate = after(source.requestDate, 2);
    const body: SavePurchaseOrderRequest = {
      code: null,
      orderDate,
      supplierId: pick(suppliers, index).id,
      warehouseId: source.warehouseId,
      requisitionId: source.id,
      referenceNo: null,
      expectedReceiveDate: after(orderDate, 5),
      paymentTypeId: index % 5 === 0 ? await lookupByCode(api, 'payment-type', 'CASH') : credit,
      paymentDays: 30,
      isVatInclusive: false,
      itemTypeId: null,
      shippingAddress: null,
      headerDiscount: null,
      deliveryCharge: index % 3 === 0 ? 1500 : null,
      laborCharge: null,
      otherCharge: null,
      remarks: null,
      lines: source.lines
        .filter((l) => l.quantity > 0)
        .map((l) => ({
          itemId: l.itemId,
          quantity: l.quantity,
          price: l.rate,
          discount: null,
          vatPercentage: 5,
          specification: null,
        })),
    };
    await submit(api, path, body, index, 28);
  });
}

async function receives({ api }: Context) {
  const path = `${base}/purchase-receives`;
  const orderDates = await dates(api, `${base}/purchase-orders`, 'orderDate');
  await ensure(api, 'Purchase receives', path, 25, async (index) => {
    const source = (await api.get<ReceiveOrderOption[]>(`${path}/orders`))
      .filter((o) => o.isActive && o.lines.some((l) => l.remaining > 0))
      .sort(byId)[0];
    if (!source) return false;
    const receiveDate = after(orderDates.get(source.id)!, 5);
    const body: SavePurchaseReceiveRequest = {
      code: null,
      receiveDate,
      purchaseOrderId: source.id,
      warehouseId: source.warehouseId,
      challanNo: `CH-${2400 + index}`,
      challanDate: receiveDate,
      vatChallanNo: `MUSHAK-6.3-${5100 + index}`,
      paymentTypeId: source.paymentTypeId,
      paymentDays: source.paymentDays,
      isVatInclusive: source.isVatInclusive,
      headerDiscount: null,
      deliveryCharge: null,
      laborCharge: index % 4 === 0 ? 800 : null,
      otherCharge: null,
      remarks: null,
      lines: source.lines
        .filter((l) => l.remaining > 0)
        .map((l, k) => ({
          itemId: l.itemId,
          quantity: l.remaining,
          price: l.price,
          discount: l.discount || null,
          vatPercentage: l.vatPercentage,
          batch: `B${24 + (index % 3)}${String(index * 10 + k).padStart(3, '0')}`,
        })),
    };
    await submit(api, path, body, index, 25);
  });
}

async function returns({ api }: Context) {
  const path = `${base}/purchase-returns`;
  const receiveDates = await dates(api, `${base}/purchase-receives`, 'receiveDate');
  await ensure(api, 'Purchase returns', path, 20, async (index) => {
    const used = new Set(
      (await all<{ purchaseReceiveId: number }>(api, path)).map((r) => r.purchaseReceiveId),
    );
    const source = (await api.get<ReturnReceiveOption[]>(`${path}/receives`))
      .filter((r) => r.isActive && !used.has(r.id) && r.lines.some((l) => l.remaining > 0))
      .sort(byId)[0];
    if (!source) return false;
    const line = source.lines.find((l) => l.remaining > 0)!;
    const body: SavePurchaseReturnRequest = {
      code: null,
      returnDate: after(receiveDates.get(source.id)!, 6),
      purchaseReceiveId: source.id,
      warehouseId: source.warehouseId,
      reasonId: await lookup(api, 'return-reason', index),
      isVatInclusive: source.isVatInclusive,
      remarks: null,
      lines: [
        {
          itemId: line.itemId,
          quantity: Math.max(1, Math.round(line.remaining * 0.05)),
          price: line.price,
          discount: line.discount || null,
          vatPercentage: line.vatPercentage,
          batch: line.batch,
        },
      ],
    };
    await submit(api, path, body, index, 20);
  });
}

export async function paymentMethod(context: Context, index: number) {
  const code = pick(['CHEQUE', 'CASH', 'BANK', 'MFS', 'CHEQUE'], index);
  const methodId = await lookupByCode(context.api, 'payment-method', code);
  const type = code === 'CASH' ? null : code === 'MFS' ? 'mobile' : 'bank';
  const banks = context.banks.filter((b) => b.type === type);
  return { methodId, bankId: type && methodId && banks.length ? pick(banks, index).id : null };
}

async function payments(context: Context) {
  const { api } = context;
  const path = `${base}/purchase-payments`;
  type Receive = { id: number; supplierId: number; receiveDate: string; status: string };
  const receivesList = (await all<Receive>(api, `${base}/purchase-receives`))
    .filter((r) => r.status === 'approved')
    .sort(byId);
  await ensure(api, 'Purchase payments', path, 22, async (index) => {
    for (const receive of receivesList) {
      const payable = await api.get<SupplierPayable>(
        `${path}/bills?supplierId=${receive.supplierId}`,
      );
      const bill = payable.bills.find((b) => b.id === receive.id && b.due > 0);
      if (!bill) continue;
      const vds = round(bill.due * 0.015);
      const tds = round(bill.due * 0.02);
      const share = index % 4 === 3 ? 0.5 : 1;
      const { methodId, bankId } = await paymentMethod(context, index);
      const paymentDate = after(receive.receiveDate, 12 + (index % 10));
      const body: SavePurchasePaymentRequest = {
        code: null,
        paymentDate,
        supplierId: receive.supplierId,
        isAdvance: false,
        paymentMethodId: methodId,
        bankAccountId: bankId,
        payeeName: null,
        bankAccountNo: null,
        instrumentNo: bankId ? `CHQ${700100 + index}` : null,
        instrumentDate: bankId ? paymentDate : null,
        remarks: null,
        advanceAmount: null,
        lines: [
          {
            purchaseReceiveId: bill.id,
            paymentAmount: round((bill.due - vds - tds) * share),
            vds: round(vds * share),
            tds: round(tds * share),
            discountAmount: null,
            advanceAdjusted: null,
          },
        ],
      };
      return submit(api, path, body, index, 22);
    }
    return false;
  });
}

async function taxDeposits(context: Context) {
  const { api } = context;
  const path = '/accounting/tax-deposits';
  await ensure(api, 'Tax deposits', path, 20, async (index) => {
    const type = index % 2 === 0 ? 'vds' : 'tds';
    const pending = (await api.get<PendingTax[]>(`${path}/pending?type=${type}`)).filter(
      (p) => p.remaining > 0,
    );
    const tax = pending.sort((a, b) => a.purchasePaymentId - b.purchasePaymentId)[0];
    if (!tax) return false;
    const { methodId, bankId } = await paymentMethod(context, 0);
    const depositDate = after(tax.paymentDate, 7);
    const body: SaveTaxDepositRequest = {
      code: null,
      depositDate,
      type,
      paymentMethodId: methodId,
      bankAccountId: bankId,
      challanNo: `TR-${type.toUpperCase()}-${8800 + index}`,
      challanDate: depositDate,
      remarks: null,
      lines: [{ purchasePaymentId: tax.purchasePaymentId, amount: tax.remaining }],
    };
    await submit(api, path, body, index, 20);
  });
}
