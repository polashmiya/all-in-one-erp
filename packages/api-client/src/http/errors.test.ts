import { fieldPath } from './errors';

describe('fieldPath', () => {
  it('turns server error keys into form paths, with line numbers as indexes', () => {
    expect(fieldPath('customerId')).toEqual(['customerId']);
    expect(fieldPath('customData.note')).toEqual(['customData', 'note']);
    expect(fieldPath('lines[2].shelfLife')).toEqual(['lines', 2, 'shelfLife']);
  });
});
