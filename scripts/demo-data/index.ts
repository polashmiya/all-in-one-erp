import { seedJournals } from './accounting.ts';
import { connect, signIn } from './api.ts';
import { loadContext } from './context.ts';
import { seedStockAdjustments, seedStockTransfers } from './inventory.ts';
import { seedProcurement } from './procurement.ts';
import { seedSales } from './sales.ts';
import {
  seedBankAccounts,
  seedItemMasterData,
  seedItems,
  seedPartners,
  seedPeople,
  seedPricing,
} from './setup.ts';

const session = await signIn();

for (const unit of session.businessUnits) {
  console.log(`\n${unit.name}`);
  const api = connect(unit, session.accessToken);
  await seedItemMasterData(api);
  await seedPartners(api);
  await seedItems(api);
  await seedPeople(api);
  await seedBankAccounts(api);
  await seedPricing(api);

  const context = await loadContext(api);
  await seedJournals(context);
  await seedStockAdjustments(context);
  await seedProcurement(context);
  await seedStockTransfers(context);
  await seedSales(context);
}

console.log('\nDemo data is ready.');
