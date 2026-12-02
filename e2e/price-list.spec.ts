import { expect, test, type Page } from '@playwright/test';
import { E2E } from './e2e.config';
import {
  button,
  createCustomer,
  createItem,
  erpHeaders,
  lookupId,
  signInErp,
  unique,
} from './support';

const PATH = '/app/sales/price-list';
const ORDER_PATH = '/app/sales/sales-order';

async function choose(page: Page, label: string, text: string) {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('combobox', { name: label, exact: true }).fill(text);
  await page.locator('.ant-select-item-option').filter({ hasText: text }).first().click();
}

async function pickItem(page: Page, search: string, name: string) {
  await page.locator('.erp-lines__add').getByRole('combobox').fill(search);
  await page.locator('.ant-select-item-option').filter({ hasText: name }).click();
}

test('a price list sets the price on a sales order', async ({ browser, request }) => {
  const id = unique();
  const itemName = `E2E priced ${id}`;
  const listName = `E2E list ${id}`;
  const customerName = `E2E customer ${id}`;
  const headers = await erpHeaders(request);
  const wholesale = await lookupId(request, headers, 'price-type', 'WHOLESALE');
  await createItem(request, itemName, 100);
  await createCustomer(request, customerName, wholesale);
  let listId: string | undefined;

  try {
    const erp = await browser.newPage({ baseURL: E2E.erpUrl });
    await signInErp(erp);

    await erp.goto(`${PATH}/new`);
    await erp.getByRole('textbox', { name: 'Name', exact: true }).fill(listName);
    await choose(erp, 'Price type', 'Wholesale');
    await expect(erp.getByRole('combobox', { name: 'Customer', exact: true })).toBeDisabled();

    await pickItem(erp, id, itemName);
    await erp.locator('[id$="lines_0_price"]').fill('80');
    await pickItem(erp, id, itemName);
    await erp.locator('[id$="lines_1_quantity"]').fill('10');
    await erp.locator('[id$="lines_1_price"]').fill('70');
    await button(erp, 'Save price list').click();
    await expect(erp).toHaveURL(/price-list\/\d+$/);
    listId = erp.url().split('/').pop();
    await expect(erp.getByText(listName).first()).toBeVisible();

    await erp.goto(`${ORDER_PATH}/new`);
    await choose(erp, 'Customer', customerName);
    await pickItem(erp, id, itemName);
    const price = erp.locator('[id$="lines_0_price"]');
    const row = erp.locator('.erp-lines .ant-table tbody tr').filter({ hasText: itemName });
    await expect(price).toHaveValue(/^\D*80(\.0+)?$/);
    await expect(row).toContainText(listName);

    await erp.locator('[id$="lines_0_quantity"]').fill('10');
    await expect(price).toHaveValue(/^\D*70(\.0+)?$/);

    await price.fill('65');
    await erp.locator('[id$="lines_0_quantity"]').fill('2');
    await erp.waitForTimeout(1000);
    await expect(price).toHaveValue(/^\D*65(\.0+)?$/);
  } finally {
    if (listId) {
      await request.post(`${E2E.apiUrl}/api/erp/sales/price-lists/status`, {
        headers,
        data: { ids: [Number(listId)], isActive: false },
      });
    }
  }
});
