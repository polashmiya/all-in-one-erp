import type {
  SaveJournalLine,
  SaveJournalRequest,
} from '../../packages/api-client/src/generated/model/index.ts';
import { all, daysAgo, ensure, pick, round, spread, submit } from './api.ts';
import type { Context } from './context.ts';
import { journals } from './data.ts';

const capital = 30000000;
const cashShare = 4000000;

export async function seedJournals({ api, banks }: Context) {
  const path = '/accounting/journals';
  const accounts = await all<{ id: number; code: string }>(api, '/accounting/chart-of-accounts');
  const account = (code: string) => accounts.find((a) => a.code === code)!.id;
  const bankLedgers = banks.filter((b) => b.type === 'bank').map((b) => b.chartOfAccountId);
  const ledger = (key: string, index: number) =>
    key === 'bank' && bankLedgers.length
      ? pick(bankLedgers, index)
      : account(key === 'cash' ? '1110' : key);
  const line = (
    chartOfAccountId: number,
    debit: number | null,
    credit: number | null,
  ): SaveJournalLine => ({
    chartOfAccountId,
    supplierId: null,
    debit,
    credit,
    remarks: null,
  });

  await ensure(api, 'Manual journals', `${path}?source=manual`, 20, async (index) => {
    let body: SaveJournalRequest;
    if (index === 0) {
      const each = round((capital - cashShare) / Math.max(1, banks.length));
      body = {
        code: null,
        journalDate: daysAgo(182),
        narration: 'Owner capital deposited',
        lines: [
          line(account('1110'), cashShare, null),
          ...banks.map((b) => line(b.chartOfAccountId, each, null)),
          line(account('5100'), null, round(cashShare + each * banks.length)),
        ],
      };
    } else {
      const [narration, expense, paidFrom, amount] = pick(journals, index - 1);
      const value = round(amount * (0.9 + (index % 5) * 0.05));
      body = {
        code: null,
        journalDate: spread(index, 20, 170, 3),
        narration,
        lines: [
          line(ledger(expense, index), value, null),
          line(ledger(paidFrom, index), null, value),
        ],
      };
    }
    await submit(api, path, body, index, 20);
  });
}
