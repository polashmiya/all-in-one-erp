import { all, type Api } from './api.ts';
import { loadItems, units, type ItemRef } from './setup.ts';

export type Party = { id: number; name: string };

export type Context = {
  api: Api;
  items: ItemRef[];
  suppliers: Party[];
  customers: Party[];
  warehouses: { id: string; code: string }[];
  office: string | null;
  banks: { id: number; type: string; chartOfAccountId: number }[];
};

export async function loadContext(api: Api): Promise<Context> {
  const offices = await units(api, 'offices');
  return {
    api,
    items: await loadItems(api),
    suppliers: await all<Party>(api, '/partner-management/suppliers'),
    customers: await all<Party>(api, '/partner-management/customers'),
    warehouses: await units(api, 'warehouses'),
    office: offices[0]?.id ?? null,
    banks: await all<Context['banks'][number]>(api, '/accounting/bank-accounts'),
  };
}

export async function dates(api: Api, path: string, field: string) {
  const rows = await all<Record<string, unknown>>(api, path);
  return new Map(rows.map((r) => [r.id as number, r[field] as string]));
}

export const byId = <T extends { id: number }>(a: T, b: T) => a.id - b.id;
