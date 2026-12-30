import { deleteHolidays } from '../setupApi';
import { removeAssignment } from '../timetableApi';

const mockResult = jest.fn<Promise<{ error: null; count: number | null }>, []>();
const mockDelete = jest.fn();

jest.mock('../supabaseClient', () => ({
  supabase: {
    from: () => ({
      delete: (options: unknown) => {
        mockDelete(options);
        const chain = {
          eq: () => mockResult(),
          in: () => mockResult(),
        };
        return chain;
      },
    }),
  },
}));

beforeEach(() => jest.clearAllMocks());

test('removing a teacher assignment asks for the count and passes when a row went', async () => {
  mockResult.mockResolvedValue({ error: null, count: 1 });
  await expect(removeAssignment('a1')).resolves.toBeUndefined();
  expect(mockDelete).toHaveBeenCalledWith({ count: 'exact' });
});

test('a delete that removed nothing says someone else removed it first', async () => {
  mockResult.mockResolvedValue({ error: null, count: 0 });
  await expect(removeAssignment('a1')).rejects.toMatchObject({ code: 'gone' });
  await expect(deleteHolidays(['h1', 'h2'])).rejects.toMatchObject({ code: 'gone' });
});

test('a refused delete (42501) names a deletion as a possible cause', async () => {
  mockResult.mockResolvedValue({
    error: { code: '42501', message: 'not allowed' },
    count: null,
  } as unknown as { error: null; count: null });
  await expect(removeAssignment('a1')).rejects.toMatchObject({ code: 'change_refused' });
});

test('deleting holidays passes when at least one went', async () => {
  mockResult.mockResolvedValue({ error: null, count: 2 });
  await expect(deleteHolidays(['h1', 'h2'])).resolves.toBeUndefined();
});
