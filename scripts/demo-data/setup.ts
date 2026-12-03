import type {
  SaveBankAccountRequest,
  SaveCustomerRequest,
  SaveEmployeeRequest,
  SaveItemCategoryRequest,
  SaveItemDepartmentRequest,
  SaveItemRequest,
  SaveItemSubCategoryRequest,
  SavePriceListRequest,
  SavePricingRuleRequest,
  SaveRoleRequest,
  SaveSupplierRequest,
  SaveUomRequest,
} from '../../packages/api-client/src/generated/model/index.ts';
import { all, daysAgo, ensure, pick, round, type Api } from './api.ts';
import * as data from './data.ts';

type Row = { id: number; code?: string; name: string; isActive?: boolean };
type Lookup = { id: number; code: string | null; isActive: boolean; isDefault: boolean };

const lookups = new Map<string, Promise<Lookup[]>>();

export async function lookup(api: Api, type: string, index?: number) {
  const key = `${api.unit.id}:${type}`;
  if (!lookups.has(key)) lookups.set(key, api.get<Lookup[]>(`/lookups/${type}`));
  const values = (await lookups.get(key)!).filter((v) => v.isActive);
  if (values.length === 0) return null;
  if (index === undefined) return (values.find((v) => v.isDefault) ?? values[0]!).id;
  return pick(values, index).id;
}

export async function lookupByCode(api: Api, type: string, code: string) {
  await lookup(api, type);
  const values = await lookups.get(`${api.unit.id}:${type}`)!;
  return values.find((v) => v.code === code)?.id ?? null;
}

async function fill<T>(
  api: Api,
  label: string,
  path: string,
  target: number,
  candidates: readonly T[],
  exists: (candidate: T, rows: Row[]) => boolean,
  body: (candidate: T) => Promise<unknown> | unknown,
) {
  const rows = await all<Row>(api, path);
  const missing = candidates
    .filter((c) => !exists(c, rows))
    .slice(0, Math.max(0, target - rows.length));
  for (const candidate of missing) await api.post(path, await body(candidate));
  console.log(`  ${label}: ${rows.length + missing.length} (${missing.length} new)`);
}

export async function seedItemMasterData(api: Api) {
  const base = '/item-management';
  await fill(
    api,
    'Item departments',
    `${base}/departments`,
    20,
    data.departments,
    ([code], rows) => rows.some((r) => r.code === code),
    ([code, name]): SaveItemDepartmentRequest => ({
      code,
      name,
      serial: null,
      imageSource: null,
      isActive: true,
    }),
  );

  const departments = await all<Row>(api, `${base}/departments`);
  await fill(
    api,
    'Item categories',
    `${base}/categories`,
    20,
    data.categories.filter(([, , dept]) => departments.some((d) => d.code === dept)),
    ([code], rows) => rows.some((r) => r.code === code),
    ([code, name, dept]): SaveItemCategoryRequest => ({
      departmentId: departments.find((d) => d.code === dept)!.id,
      code,
      name,
      imageSource: null,
      isActive: true,
    }),
  );

  const categories = await all<Row>(api, `${base}/categories`);
  await fill(
    api,
    'Item sub categories',
    `${base}/sub-categories`,
    20,
    data.subCategories.filter(([, cat]) => categories.some((c) => c.code === cat)),
    ([name, cat], rows) =>
      rows.some(
        (r) =>
          r.name === name &&
          (r as Row & { categoryId: number }).categoryId ===
            categories.find((c) => c.code === cat)!.id,
      ),
    ([name, cat]): SaveItemSubCategoryRequest => ({
      categoryId: categories.find((c) => c.code === cat)!.id,
      name,
      imageSource: null,
      isActive: true,
    }),
  );

  await fill(
    api,
    'Units of measure',
    `${base}/uoms`,
    20,
    data.uoms,
    ([code], rows) => rows.some((r) => r.code === code),
    ([code, name, description]): SaveUomRequest => ({
      code,
      name,
      description,
      isDecimalAllowed: false,
      roundingLength: null,
      isActive: true,
    }),
  );
}

type MinorRow = Row & { categoryName: string; subCategoryName: string };

export async function seedItems(api: Api) {
  const base = '/item-management';
  const minors = (await all<MinorRow>(api, `${base}/minor-categories`)).filter((m) => m.isActive);
  const uoms = await all<Row>(api, `${base}/uoms`);
  const minorOf = (path: string) =>
    minors.find((m) => `${m.categoryName}|${m.subCategoryName}|${m.name}` === path);
  const eligible = data.items.filter((i) => minorOf(i.minor) && uoms.some((u) => u.code === i.uom));
  const supplyType = await lookup(api, 'vat-supply-type');
  const itemType = await lookupByCode(api, 'item-type', 'FG');
  const suppliers = await all<Row>(api, '/partner-management/suppliers');

  await fill(
    api,
    'Items',
    `${base}/items`,
    eligible.length,
    eligible,
    (seed, rows) => rows.some((r) => r.name === seed.name),
    (seed): SaveItemRequest => ({
      code: null,
      name: seed.name,
      description: null,
      itemTypeId: itemType,
      hsCode: '3004.90.99',
      minorCategoryId: minorOf(seed.minor)!.id,
      isAutoBarcode: true,
      barCode: null,
      isChildBarcode: false,
      masterItemId: null,
      supplierId: suppliers.length ? pick(suppliers, data.items.indexOf(seed)).id : null,
      uomId: uoms.find((u) => u.code === seed.uom)!.id,
      altUomId: null,
      altUomConversionQty: null,
      isNoDecimalQty: true,
      averageCostPrice: null,
      lastCostPrice: seed.cost,
      salesPrice: seed.price,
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
    }),
  );
}

const phone = (seed: number) => `01${7 + (seed % 3)}${String(10000000 + seed * 7919).slice(-8)}`;
const districts = [
  'Dhaka',
  'Gazipur',
  'Narayanganj',
  'Chattogram',
  'Cumilla',
  'Sylhet',
  'Rajshahi',
  'Khulna',
];

export async function seedPartners(api: Api) {
  const allDistricts = await api.get<Row[]>('/locations/districts');
  const district = (index: number) =>
    allDistricts.find((d) => d.name === pick(districts, index))?.id ?? null;
  const city = api.unit.code === 'CTG' ? 'Chattogram' : 'Dhaka';

  await fill(
    api,
    'Suppliers',
    '/partner-management/suppliers',
    20,
    data.suppliers,
    (name, rows) => rows.some((r) => r.name === name),
    async (name): Promise<SaveSupplierRequest> => {
      const index = data.suppliers.indexOf(name);
      return {
        code: null,
        name,
        billingName: name,
        groupId: await lookup(api, 'supplier-group', index),
        mobile: phone(index + 100),
        email: `sales@${name.toLowerCase().replace(/[^a-z]+/g, '')}.com.bd`,
        contactPerson: pick(data.people, index + 3),
        contactMobile: phone(index + 200),
        address: `House ${index + 12}, Road ${index + 3}, ${pick(districts, index)}`,
        city: pick(districts, index),
        districtId: district(index),
        thanaId: null,
        isForeign: false,
        creditLimit: 500000 + index * 50000,
        paymentDays: pick([15, 30, 45, 60], index),
        tolerance: null,
        binNumber: String(100000000 + index * 1234567).slice(0, 9) + '-0101',
        tinNumber: String(300000000000 + index * 987654321),
        tradeLicenseNumber: `TRAD/DNCC/${String(index + 1).padStart(6, '0')}/2025`,
        nid: null,
        centralVatRegistrationNo: null,
        isVatNotApplicable: false,
        isVdsApplicable: index % 3 === 0,
        remarks: null,
        isActive: true,
      };
    },
  );

  await fill(
    api,
    'Customers',
    '/partner-management/customers',
    25,
    data.customers,
    (name, rows) => rows.some((r) => r.name === name),
    async (name): Promise<SaveCustomerRequest> => {
      const index = data.customers.indexOf(name);
      return {
        code: null,
        name,
        billingName: name,
        groupId: await lookup(api, 'customer-group', index),
        priceTypeId: await lookup(api, 'price-type', index),
        mobile: phone(index + 300),
        email: null,
        contactPerson: pick(data.people, index + 7),
        contactMobile: phone(index + 400),
        address: `Shop ${index + 1}, ${pick(['Main Road', 'Hospital Road', 'College Gate', 'Station Road'], index)}, ${city}`,
        city,
        districtId: district(api.unit.code === 'CTG' ? 3 : index % 3),
        thanaId: null,
        territoryId: await lookup(api, 'territory', index),
        isForeign: false,
        creditLimit: 100000 + index * 20000,
        paymentDays: pick([7, 15, 30], index),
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
      };
    },
  );
}

type Tree = {
  key: string;
  subModules: { key: string; features: { code: string; actions: string[] }[] }[];
}[];
type RoleRow = { id: string; name: string };

export async function seedPeople(api: Api) {
  const tree = await api.get<Tree>('/user-management/permission-tree');
  const permissions = (tags: readonly string[]) =>
    tree.flatMap((m) =>
      m.subModules
        .filter((s) => tags.includes(m.key) || tags.includes(s.key))
        .flatMap((s) => s.features.flatMap((f) => f.actions.map((a) => `${f.code}.${a}`))),
    );
  await fill(
    api,
    'Roles',
    '/user-management/roles',
    20,
    data.roles,
    ([name], rows) => rows.some((r) => r.name === name),
    ([name, tags]): SaveRoleRequest => ({
      name,
      description: `${name} (${tags.join(', ')})`,
      isActive: true,
      permissions: permissions(tags),
    }),
  );

  const roles = (await all<RoleRow>(api, '/user-management/roles')).filter((r) =>
    data.roles.some(([n]) => n === r.name),
  );
  const offices = await units(api, 'offices');
  const warehouses = await units(api, 'warehouses');
  const suffix = api.unit.code.toLowerCase();
  const shift = api.unit.code === 'CTG' ? 5 : 0;
  const nameOf = (index: number) =>
    `${data.people[index]!.split(' ')[0]} ${data.people[(index + shift) % data.people.length]!.split(' ')[1]}`;

  await ensure(api, 'Employees and users', '/user-management/employees', 20, async (index) => {
    const name = nameOf(index);
    const username = `${name.toLowerCase().replace(/\s+/g, '.')}.${suffix}`;
    const body: SaveEmployeeRequest = {
      code: null,
      name,
      nameBn: null,
      imageSource: null,
      designationId: await lookup(api, 'designation', index),
      departmentId: await lookup(api, 'employee-department', index),
      departmentSectionId: null,
      employeeTypeId: await lookup(api, 'employee-type', index),
      mobile: phone(index + 500),
      email: `${username}@demopharma.com`,
      officialContact: null,
      emergencyMobile: null,
      fatherName: null,
      motherName: null,
      dateOfBirth: daysAgo(365 * (24 + (index % 20)) + index * 11),
      genderId: await lookup(api, 'gender', index),
      religionId: null,
      bloodGroupId: await lookup(api, 'blood-group', index),
      nid: null,
      presentAddress: null,
      permanentAddress: null,
      signatureImage: null,
      homeBusinessUnitId: api.unit.id,
      officeId: offices.length ? pick(offices, index).id : null,
      warehouseId: warehouses.length ? pick(warehouses, index).id : null,
      location: null,
      joiningDate: daysAgo(400 + index * 37),
      confirmationDate: null,
      terminationDate: null,
      supervisorId: null,
      lineManagerId: null,
      attendanceId: null,
      cardNumber: null,
      isSalesRepresentative: index % 4 === 1,
      isServiceStaff: false,
      isActive: true,
      user: { username, password: 'Demo@12345' },
    };
    await api.post('/user-management/employees', body);
    const user = (
      await all<{ id: string; username: string; roleId: string | null }>(
        api,
        '/user-management/users',
      )
    ).find((u) => u.username === username);
    if (user && !user.roleId && roles.length)
      await api.put(`/user-management/users/${user.id}/role`, { roleId: pick(roles, index).id });
  });
}

type Structure = {
  id: string;
  code: string;
  name: string;
  parentId: string;
  isActive: boolean;
  officeId: string | null;
};

export async function units(api: Api, kind: 'offices' | 'warehouses') {
  const rows = await api.get<Structure[]>(`/user-management/structure/${kind}`);
  return rows
    .filter((r) => r.parentId === api.unit.id && r.isActive)
    .sort((a, b) => a.code.localeCompare(b.code));
}

export async function seedBankAccounts(api: Api) {
  const areas = data.branches[api.unit.code] ?? ['Main'];
  await fill(
    api,
    'Bank and mobile accounts',
    '/accounting/bank-accounts',
    20,
    data.banks,
    ([bank], rows) => rows.some((r) => r.name.startsWith(bank)),
    ([bank, type]): SaveBankAccountRequest => {
      const index = data.banks.findIndex(([b]) => b === bank);
      const branch = pick(areas, index);
      return {
        name: type === 'bank' ? `${bank} ${branch}` : `${bank} ${api.unit.code}`,
        type,
        bankName: type === 'bank' ? bank : null,
        branchName: type === 'bank' ? branch : null,
        accountNo:
          type === 'bank'
            ? `${1000 + index}-${api.unit.code}-${String(index * 73421).padStart(7, '0')}`
            : `01${7 + (index % 3)}${String(20000000 + index * 3571).slice(-8)}`,
        routingNo: type === 'bank' ? String(100260000 + index * 13).slice(0, 9) : null,
        chartOfAccountId: null,
        isActive: true,
      };
    },
  );
}

export type ItemRef = {
  id: number;
  code: string;
  name: string;
  uomId: number;
  rate: number;
  vatPercentage: number;
  salesPrice: number;
};

export async function loadItems(api: Api): Promise<ItemRef[]> {
  const rows = (
    await all<{ id: number; code: string; isActive: boolean }>(api, '/item-management/items')
  ).filter((r) => r.isActive);
  const items: ItemRef[] = [];
  for (const row of rows) {
    const options = await api.get<ItemRef[]>(
      `/documents/items?search=${encodeURIComponent(row.code)}`,
    );
    const option = options.find((o) => o.id === row.id);
    if (option)
      items.push({ ...option, salesPrice: option.salesPrice || round(option.rate * 1.3) });
  }
  return items;
}

export async function seedPricing(api: Api) {
  const items = await loadItems(api);
  const customers = await all<Row>(api, '/partner-management/customers');
  const names = [
    'Hospital contract',
    'Pharmacy chain',
    'Wholesale',
    'Clinic',
    'Seasonal',
    'Retail',
  ];

  await ensure(api, 'Price lists', '/sales/price-lists', 20, async (index) => {
    const factor = pick([0.92, 0.95, 0.9, 0.97], index);
    const group = index % 5 === 1;
    const priceType = index % 5 === 3 && index < 15;
    const body: SavePriceListRequest = {
      code: null,
      name: `${pick(names, index)} price list ${index + 1}`,
      customerId: group || priceType ? null : pick(customers, index).id,
      customerGroupId: group ? await lookup(api, 'customer-group', Math.floor(index / 5)) : null,
      priceTypeId: priceType ? await lookup(api, 'price-type', Math.floor(index / 5)) : null,
      validFrom: daysAgo(180 - index * 3),
      validTo: index % 4 === 3 ? daysAgo(20) : null,
      remarks: null,
      lines: [0, 1, 2, 3].map((k) => {
        const item = pick(items, index * 2 + k);
        return {
          itemId: item.id,
          quantity: k === 3 ? 50 : 1,
          price: round(item.salesPrice * (k === 3 ? factor - 0.03 : factor)),
        };
      }),
    };
    await api.post('/sales/price-lists', body);
  });

  await ensure(api, 'Pricing rules', '/sales/pricing-rules', 20, async (index) => {
    const free = index % 4 === 0;
    const item = pick(items, index * 3);
    const onOrder = index % 4 === 3;
    const body: SavePricingRuleRequest = {
      code: null,
      name: free
        ? `Buy 10 get 1: ${item.name}`
        : onOrder
          ? `Order over ${(index + 1) * 5}k discount`
          : `Bulk discount ${item.name}`,
      validFrom: daysAgo(170 - index * 4),
      validTo: index % 5 === 4 ? daysAgo(10) : null,
      priority: index + 1,
      isExclusive: index % 6 === 0,
      appliesOn: onOrder ? 'order' : 'line',
      slabOn: onOrder ? 'amount' : 'quantity',
      countedOn: onOrder ? 'all' : 'line',
      forQuotation: true,
      forOrder: true,
      forDelivery: false,
      remarks: null,
      targets: onOrder
        ? [{ kind: 'customer-group', valueId: (await lookup(api, 'customer-group', index))! }]
        : [{ kind: 'item', valueId: item.id }],
      slabs: free
        ? [
            {
              fromValue: 10,
              reward: 'free',
              value: null,
              freeItemId: item.id,
              freeQuantity: 1,
              forEvery: true,
            },
          ]
        : onOrder
          ? [
              {
                fromValue: (index + 1) * 5000,
                reward: 'percent',
                value: 2 + (index % 3),
                freeItemId: null,
                freeQuantity: null,
                forEvery: false,
              },
            ]
          : [
              {
                fromValue: 20,
                reward: 'percent',
                value: 3,
                freeItemId: null,
                freeQuantity: null,
                forEvery: false,
              },
              {
                fromValue: 50,
                reward: 'percent',
                value: 5,
                freeItemId: null,
                freeQuantity: null,
                forEvery: false,
              },
            ],
    };
    await api.post('/sales/pricing-rules', body);
  });
}
