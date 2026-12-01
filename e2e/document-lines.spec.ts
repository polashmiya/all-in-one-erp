import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { E2E } from './e2e.config';

const FEATURE = 'procurement.purchase-requisition';
const PATH = '/app/procurement/purchase-requisition';
const WAREHOUSE = 'Central Warehouse';

const unique = () => Date.now().toString(36).toUpperCase();

const button = (scope: Page | Locator, text: string) =>
  scope.getByRole('button').filter({ hasText: new RegExp(`^\\s*${text}\\s*$`) });

async function signIn(page: Page, user: { email: string; password: string }) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await button(page, 'Sign in').click();
}

async function login(request: APIRequestContext, area: 'panel' | 'erp') {
  const user = area === 'panel' ? E2E.panelUser : E2E.erpUser;
  const response = await request.post(`${E2E.apiUrl}/api/${area}/auth/login`, {
    data: { login: user.email, password: user.password },
  });
  return (await response.json()) as {
    accessToken: string;
    businessUnits?: { id: string; name: string }[];
  };
}

async function erpHeaders(request: APIRequestContext) {
  const session = await login(request, 'erp');
  const unit = session.businessUnits!.find((u) => u.name === E2E.businessUnit)!;
  return { Authorization: `Bearer ${session.accessToken}`, 'X-Business-Unit': unit.id };
}

async function firstActive(
  request: APIRequestContext,
  headers: Record<string, string>,
  path: string,
) {
  const response = await request.get(`${E2E.apiUrl}/api/erp/item-management/${path}`, { headers });
  const { items } = (await response.json()) as { items: { id: number; isActive: boolean }[] };
  return items.find((row) => row.isActive)!.id;
}

async function firstLookup(
  request: APIRequestContext,
  headers: Record<string, string>,
  type: string,
) {
  const response = await request.get(`${E2E.apiUrl}/api/erp/lookups/${type}`, { headers });
  const values = (await response.json()) as { id: number; isActive: boolean }[];
  return values.find((value) => value.isActive)!.id;
}

async function createItem(request: APIRequestContext, name: string) {
  const headers = await erpHeaders(request);
  const supplyType = await firstLookup(request, headers, 'vat-supply-type');
  const response = await request.post(`${E2E.apiUrl}/api/erp/item-management/items`, {
    headers,
    data: {
      code: null,
      name,
      description: null,
      itemTypeId: await firstLookup(request, headers, 'item-type'),
      hsCode: '3004.90.99',
      minorCategoryId: await firstActive(request, headers, 'minor-categories'),
      isAutoBarcode: true,
      barCode: null,
      isChildBarcode: false,
      masterItemId: null,
      supplierId: null,
      uomId: await firstActive(request, headers, 'uoms'),
      altUomId: null,
      altUomConversionQty: null,
      isNoDecimalQty: false,
      averageCostPrice: null,
      lastCostPrice: 25,
      salesPrice: null,
      purchaseSupplyTypeId: supplyType,
      purchaseVatPercentage: null,
      salesSupplyTypeId: supplyType,
      salesVatPercentage: null,
      sdPercentage: null,
      isVatInclusive: false,
      isVatRebatable: false,
      isSaleable: false,
      isPurchase: true,
      isNegativeSales: false,
      isMultipleSalesPrice: false,
      imageSource: null,
      isActive: true,
    },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}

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
    await signIn(erp, E2E.erpUser);
    await erp.getByText(E2E.businessUnit, { exact: true }).click();
    await button(erp, `Continue to ${E2E.businessUnit}`).click();
    await expect(erp).not.toHaveURL(/select-unit|login/);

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
