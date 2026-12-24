import { groupByName } from '../grouping';

describe('groupByName', () => {
  it('joins rows with the same name across branches, ignoring case and spaces', () => {
    const groups = groupByName([
      { id: '1', branchId: 'a', name: 'Class 10', isActive: true },
      { id: '2', branchId: 'b', name: ' class 10 ', isActive: false },
      { id: '3', branchId: 'a', name: 'Class 9', isActive: false },
    ]);
    expect(groups.map((group) => [group.name, group.branchIds, group.isActive])).toEqual([
      ['Class 10', ['a', 'b'], true],
      ['Class 9', ['a'], false],
    ]);
  });
});
