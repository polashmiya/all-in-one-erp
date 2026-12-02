import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { E2E } from './e2e.config';

export type Headers = Record<string, string>;

export const unique = () => Date.now().toString(36).toUpperCase();

export const button = (scope: Page | Locator, text: string) =>
  scope.getByRole('button').filter({ hasText: new RegExp(`^\\s*${text}\\s*$`) });

export async function signIn(page: Page, user: { email: string; password: string }) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await button(page, 'Sign in').click();
}

export async function signInErp(page: Page) {
  await signIn(page, E2E.erpUser);
  await page.getByText(E2E.businessUnit, { exact: true }).click();
  await button(page, `Continue to ${E2E.businessUnit}`).click();
  await expect(page).not.toHaveURL(/select-unit|login/);
}

export async function login(request: APIRequestContext, area: 'panel' | 'erp') {
  const user = area === 'panel' ? E2E.panelUser : E2E.erpUser;
  const response = await request.post(`${E2E.apiUrl}/api/${area}/auth/login`, {
    data: { login: user.email, password: user.password },
  });
  return (await response.json()) as {
    accessToken: string;
    businessUnits?: { id: string; name: string }[];
  };
}

export async function erpHeaders(request: APIRequestContext): Promise<Headers> {
  const session = await login(request, 'erp');
  const unit = session.businessUnits!.find((u) => u.name === E2E.businessUnit)!;
  return { Authorization: `Bearer ${session.accessToken}`, 'X-Business-Unit': unit.id };
}

async function firstActive(request: APIRequestContext, headers: Headers, path: string) {
  const response = await request.get(`${E2E.apiUrl}/api/erp/item-management/${path}`, { headers });
  const { items } = (await response.json()) as { items: { id: number; isActive: boolean }[] };
  return items.find((row) => row.isActive)!.id;
}

export async function lookupId(
  request: APIRequestContext,
  headers: Headers,
  type: string,
  code?: string,
) {
  const response = await request.get(`${E2E.apiUrl}/api/erp/lookups/${type}`, { headers });
  const values = (await response.json()) as {
    id: number;
    code: string | null;
    isActive: boolean;
  }[];
  return values.find((value) => value.isActive && (code === undefined || value.code === code))!.id;
}

async function created(response: Awaited<ReturnType<APIRequestContext['post']>>) {
  expect(response.ok(), await response.text()).toBeTruthy();
  return ((await response.json()) as { id: number }).id;
}

export async function createItem(
  request: APIRequestContext,
  name: string,
  salesPrice: number | null = null,
) {
  const headers = await erpHeaders(request);
  const supplyType = await lookupId(request, headers, 'vat-supply-type');
  return created(
    await request.post(`${E2E.apiUrl}/api/erp/item-management/items`, {
      headers,
      data: {
        code: null,
        name,
        description: null,
        itemTypeId: await lookupId(request, headers, 'item-type'),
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
        salesPrice,
        purchaseSupplyTypeId: supplyType,
        purchaseVatPercentage: null,
        salesSupplyTypeId: supplyType,
        salesVatPercentage: null,
        sdPercentage: null,
        isVatInclusive: false,
        isVatRebatable: false,
        isSaleable: true,
        isPurchase: true,
        isNegativeSales: false,
        isMultipleSalesPrice: false,
        imageSource: null,
        isActive: true,
      },
    }),
  );
}

export async function createCustomer(
  request: APIRequestContext,
  name: string,
  priceTypeId: number | null,
) {
  const headers = await erpHeaders(request);
  return created(
    await request.post(`${E2E.apiUrl}/api/erp/partner-management/customers`, {
      headers,
      data: {
        code: null,
        name,
        billingName: null,
        groupId: null,
        priceTypeId,
        mobile: null,
        email: null,
        contactPerson: null,
        contactMobile: null,
        address: null,
        city: null,
        districtId: null,
        thanaId: null,
        territoryId: null,
        isForeign: false,
        creditLimit: null,
        paymentDays: null,
        salesRepresentativeId: null,
        binNumber: null,
        tinNumber: null,
        tradeLicenseNumber: null,
        nid: null,
        centralVatRegistrationNo: null,
        isVatNotApplicable: false,
        isVdsApplicable: false,
        dateOfBirth: null,
        genderId: null,
        profession: null,
        marriageDate: null,
        remarks: null,
        isActive: true,
      },
    }),
  );
}
