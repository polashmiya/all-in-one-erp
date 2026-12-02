import { expect, test, type APIRequestContext } from '@playwright/test';
import { E2E } from './e2e.config';
import { createItem, erpHeaders, login, signInErp, unique } from './support';

const FEATURE = 'procurement.purchase-requisition';
const PATH = '/app/procurement/purchase-requisition';
const WAREHOUSE = 'Central Warehouse';

async function fieldSettings(request: APIRequestContext) {
  const session = await login(request, 'panel');
  const headers = { Authorization: `Bearer ${session.accessToken}` };
  const search = encodeURIComponent(E2E.demoAccount);
  const accounts = await request.get(`${E2E.apiUrl}/api/panel/accounts?search=${search}`, {
    headers,
  });
  const { items } = (await accounts.json()) as { items: { id: string }[] };
  const url = (key: string) =>
    `${E2E.apiUrl}/api/panel/accounts/${items[0]!.id}/configuration/${FEATURE}/fields/${key}`;
  return {
    save: async (key: string, data: object) =>
      expect((await request.put(url(key), { headers, data })).ok()).toBeTruthy(),
    reset: (key: string) => request.delete(url(key), { headers }),
  };
}

test('item lines follow the Panel and keep the user’s grid columns', async ({
  browser,
  request,
}) => {
  const id = unique();
  const itemName = `E2E item ${id}`;
  const noteLabel = `Note ${id}`;
  await createItem(request, itemName);
  const headers = await erpHeaders(request);
  const resetColumns = () =>
    request.delete(`${E2E.apiUrl}/api/erp/table-settings?tableKey=${FEATURE}.lines`, { headers });
  await resetColumns();
  const panel = await fieldSettings(request);
  await panel.save('rate', { isVisible: false });
  await panel.save('lineRemarks', { labelEn: noteLabel });

  try {
    const erp = await browser.newPage({ baseURL: E2E.erpUrl });
    await signInErp(erp);

    await erp.goto(`${PATH}/new`);
    await erp.getByRole('combobox', { name: 'Warehouse' }).click();
    await erp.locator('.ant-select-item-option').filter({ hasText: WAREHOUSE }).first().click();

    const grid = erp.locator('.erp-lines .ant-table');
    const search = erp.locator('.erp-lines__add').getByRole('combobox');
    await expect(grid.getByRole('columnheader', { name: noteLabel })).toBeVisible();
    await expect(grid.getByRole('columnheader', { name: 'Rate', exact: true })).toHaveCount(0);

    const pickItem = async () => {
      await search.fill(id);
      await erp.locator('.ant-select-item-option').filter({ hasText: itemName }).click();
    };
    await pickItem();
    const row = grid.locator('tbody tr').filter({ hasText: itemName });
    const quantity = row.locator('[id$="lines_0_quantity"]');
    await expect(quantity).toBeFocused();
    await quantity.fill('3');
    await row.locator('[id$="lines_0_remarks"]').fill('Blue box');
    await quantity.press('Enter');
    await expect(search).toBeFocused();
    await expect(row.locator('[id$="lines_0_remarks"]')).toHaveValue('Blue box');

    await pickItem();
    await expect(erp.locator('.erp-lines__error')).toHaveText('This item is already in the list.');
    await expect(grid.locator('tbody tr').filter({ hasText: itemName })).toHaveCount(1);
    await expect(quantity).toBeFocused();
    await quantity.fill('5');
    await expect(quantity).toHaveValue('5');

    await row.hover();
    await row.getByRole('button', { name: 'Remove line' }).click();
    await expect(grid.locator('tbody tr').filter({ hasText: itemName })).toHaveCount(0);

    await grid.getByRole('button', { name: 'Columns' }).click();
    const saved = erp.waitForResponse(
      (response) =>
        response.url().includes('/table-settings') && response.request().method() !== 'GET',
    );
    await erp.locator('.ant-popover').getByRole('checkbox', { name: noteLabel }).uncheck();
    await expect(grid.getByRole('columnheader', { name: noteLabel })).toHaveCount(0);
    expect((await saved).ok()).toBeTruthy();

    await erp.reload();
    await expect(erp.locator('.erp-lines__add').getByRole('combobox')).toBeVisible();
    await expect(
      erp.locator('.erp-lines .ant-table').getByRole('columnheader', { name: noteLabel }),
    ).toHaveCount(0);
  } finally {
    await resetColumns();
    await panel.reset('rate');
    await panel.reset('lineRemarks');
  }
});
