import type {
  SaveStockAdjustmentRequest,
  SaveStockTransferRequest,
} from '../../packages/api-client/src/generated/model/index.ts';
import { daysAgo, ensure, pick, spread, submit } from './api.ts';
import type { Context } from './context.ts';
import { lookup } from './setup.ts';

export async function seedStockAdjustments({ api, items, warehouses }: Context) {
  const path = '/inventory/stock-adjustments';
  const main = warehouses[0]!;
  await ensure(api, 'Stock adjustments', path, 20, async (index) => {
    const opening = index === 0;
    const type = opening ? 'opening' : index % 3 === 0 ? 'in' : 'out';
    const body: SaveStockAdjustmentRequest = {
      code: null,
      adjustmentDate: opening ? daysAgo(180) : spread(index, 20, 165, 4),
      type,
      warehouseId: main.id,
      reasonId: opening ? null : await lookup(api, 'stock-adjustment-reason', index),
      remarks: opening
        ? 'Opening stock'
        : type === 'in'
          ? 'Found in stock count'
          : 'Damaged or expired',
      lines: (opening ? items : [0, 1].map((k) => pick(items, index * 2 + k))).map((item, k) => ({
        itemId: item.id,
        quantity: opening ? 300 + (k % 4) * 50 : 2 + ((index + k) % 4),
        rate: type === 'out' ? null : item.rate,
        remarks: null,
      })),
    };
    await submit(api, path, body, index, 20);
  });
}

export async function seedStockTransfers({ api, items, warehouses }: Context) {
  const path = '/inventory/stock-transfers';
  if (warehouses.length < 2) return console.log('  Stock transfers: skipped, one warehouse');
  await ensure(api, 'Stock transfers', path, 20, async (index) => {
    const back = index % 5 === 4 && index < 15;
    const other = pick(warehouses.slice(1), back ? index - 1 : index);
    const [from, to] = back ? [other, warehouses[0]!] : [warehouses[0]!, other];
    const body: SaveStockTransferRequest = {
      code: null,
      transferDate: spread(index, 20, 150, 2),
      fromOfficeId: null,
      fromWarehouseId: from.id,
      toOfficeId: null,
      toWarehouseId: to.id,
      remarks: back ? 'Return of unsold stock' : 'Branch replenishment',
      lines: [0, 1].map((k) => ({
        itemId: pick(items, index * 3 + k + (back ? -3 : 0) + items.length).id,
        quantity: back ? 2 : 10 + ((index * 7 + k * 5) % 4) * 5,
        remarks: null,
      })),
    };
    await submit(api, path, body, index, 20);
  });
}
