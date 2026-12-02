import { expect, test, type Page } from '@playwright/test';
import { E2E } from './e2e.config';
import { button, createCustomer, createItem, erpHeaders, signInErp, unique } from './support';

const PATH = '/app/sales/pricing-rule';
const ORDER_PATH = '/app/sales/sales-order';

async function choose(page: Page, field: string, text: string) {
  await page.locator(`[id$="${field}"]`).click();
  await page.locator(`[id$="${field}"]`).fill(text);
  await page.locator('.ant-select-item-option').filter({ hasText: text }).first().click();
}

async function option(page: Page, field: string, text: string) {
  await page.locator(`[id$="${field}"]`).click({ force: true });
  await page.locator('.ant-select-item-option').filter({ hasText: text }).first().click();
}

test('a discount rule and a free item work on a sales order', async ({ browser, request }) => {
  const id = unique();
  const itemName = `E2E offer ${id}`;
  const ruleName = `E2E rule ${id}`;
  const customerName = `E2E buyer ${id}`;
  const headers = await erpHeaders(request);
  await createItem(request, itemName, 100);
  await createCustomer(request, customerName, null);
  let ruleId: string | undefined;

  try {
    const erp = await browser.newPage({ baseURL: E2E.erpUrl });
    await signInErp(erp);

    await erp.goto(`${PATH}/new`);
    await erp.getByRole('textbox', { name: 'Name', exact: true }).fill(ruleName);
    await choose(erp, 'targets_item', id);
    await erp.locator('[id$="slabs_0_value"]').fill('10');
    await button(erp, 'Add slab').click();
    await erp.locator('[id$="slabs_1_fromValue"]').fill('10');
    await option(erp, 'slabs_1_reward', 'Free item');
    await erp.locator('[id$="slabs_1_freeQuantity"]').fill('1');
    await erp.locator('[id$="slabs_1_forEvery"]').click();
    await button(erp, 'Save rule').click();
    await expect(erp).toHaveURL(/pricing-rule\/\d+$/);
    ruleId = erp.url().split('/').pop();
    await expect(erp.getByText(ruleName).first()).toBeVisible();

    await erp.goto(`${ORDER_PATH}/new`);
    await choose(erp, 'customerId', customerName);
    await erp.locator('.erp-lines__add').getByRole('combobox').fill(id);
    await erp.locator('.ant-select-item-option').filter({ hasText: itemName }).click();
    const rows = erp.locator('.erp-lines .ant-table tbody tr').filter({ hasText: itemName });

    await erp.locator('[id$="lines_0_quantity"]').fill('2');
    await expect(erp.locator('[id$="lines_0_discount"]')).toHaveValue(/^\D*20(\.0+)?$/);
    await expect(rows.first()).toContainText(ruleName);

    await erp.locator('[id$="lines_0_quantity"]').fill('20');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(1)).toContainText('Free');
    await expect(erp.locator('[id$="lines_1_quantity"]')).toHaveValue('2');
    await expect(erp.locator('[id$="lines_0_discount"]')).toHaveValue('');

    await erp.locator('[id$="lines_0_quantity"]').fill('3');
    await expect(rows).toHaveCount(1);
  } finally {
    if (ruleId) {
      await request.post(`${E2E.apiUrl}/api/erp/sales/pricing-rules/status`, {
        headers,
        data: { ids: [Number(ruleId)], isActive: false },
      });
    }
  }
});
