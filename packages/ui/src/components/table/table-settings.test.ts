import { arrange } from './table-settings';

const columns = ['select', 'name', 'code', 'status', 'actions'].map((key) => ({ key }));
const movable = (c: { key: string }) => !['select', 'actions'].includes(c.key);
const keys = (items: { key: string }[]) => items.map((c) => c.key);

describe('arrange', () => {
  it('keeps the declared order when nothing is saved', () => {
    expect(keys(arrange(columns, movable, []))).toEqual(keys(columns));
  });

  it('moves only the movable columns, fixed ones keep their place', () => {
    expect(keys(arrange(columns, movable, ['status', 'name', 'code']))).toEqual([
      'select',
      'status',
      'name',
      'code',
      'actions',
    ]);
  });

  it('puts columns missing from the saved order after the saved ones', () => {
    expect(keys(arrange(columns, movable, ['code', 'gone']))).toEqual([
      'select',
      'code',
      'name',
      'status',
      'actions',
    ]);
  });
});
