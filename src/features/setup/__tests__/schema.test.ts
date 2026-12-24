import { branchSchema, holidaySchema, roomSchema, yearSchema } from '../schema';

const firstMessage = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.success ? null : result.error?.issues[0]?.message;

describe('setup schemas', () => {
  it('upper-cases the branch code and needs 4 letters', () => {
    const base = { name: 'Pune', address: '', phone: '', receiptFooter: '', isActive: true };
    expect(branchSchema.parse({ ...base, code: 'pune' }).code).toBe('PUNE');
    expect(firstMessage(branchSchema.safeParse({ ...base, code: 'PUN' }))).toBe(
      'setup.errors.branchCode',
    );
  });

  it('turns empty optional branch details into null', () => {
    const parsed = branchSchema.parse({
      code: 'PUNE',
      name: 'Pune',
      address: '  ',
      phone: '',
      receiptFooter: '',
      isActive: true,
    });
    expect(parsed).toMatchObject({ address: null, phone: null, receiptFooter: null });
  });

  it('needs a year that ends after it starts', () => {
    expect(
      firstMessage(
        yearSchema.safeParse({ label: '2027-28', startsOn: '2027-06-01', endsOn: '2027-06-01' }),
      ),
    ).toBe('setup.errors.endBeforeStart');
    expect(firstMessage(yearSchema.safeParse({ label: '2027', startsOn: '', endsOn: '' }))).toBe(
      'setup.errors.yearLabel',
    );
  });

  it('reads seats as a whole number from 1 to 1000', () => {
    expect(roomSchema.parse({ name: 'Room 1', capacity: '40', isActive: true }).capacity).toBe(40);
    expect(firstMessage(roomSchema.safeParse({ name: 'R', capacity: '0', isActive: true }))).toBe(
      'setup.errors.capacity',
    );
    expect(firstMessage(roomSchema.safeParse({ name: 'R', capacity: '4.5', isActive: true }))).toBe(
      'setup.errors.capacity',
    );
  });

  it('allows a one-day holiday but needs at least one batch', () => {
    const holiday = { reason: 'Diwali', startsOn: '2026-11-09', endsOn: '2026-11-09' };
    expect(holidaySchema.safeParse({ ...holiday, batchIds: ['b1'] }).success).toBe(true);
    expect(firstMessage(holidaySchema.safeParse({ ...holiday, batchIds: [] }))).toBe(
      'setup.errors.pickBatch',
    );
  });
});
