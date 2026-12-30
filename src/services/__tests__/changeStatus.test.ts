// Editing or deleting something another person already removed says so
// ("deleted or changed by someone else"), instead of "no access".
import { deleteAnnouncement, saveAnnouncement } from '../announcementsApi';
import { saveRoom, updateAcademicYear } from '../setupApi';

const mockRpc = jest.fn();
const mockUpdate = jest.fn();
const mockResult = jest.fn();

jest.mock('../supabaseClient', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: () => ({
      update: (row: unknown, options: unknown) => {
        mockUpdate(row, options);
        return { eq: () => mockResult() };
      },
      insert: () => mockResult(),
    }),
  },
}));

beforeEach(() => jest.clearAllMocks());

const post = {
  branchId: 'b1',
  classId: null,
  batchId: null,
  role: null,
  title: 'T',
  body: 'B',
  fileId: null,
  action: 'draft' as const,
  publishAt: null,
};

test('editing a post someone deleted names the deletion (42501 from the database)', async () => {
  mockRpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'not allowed' } });
  await expect(saveAnnouncement({ ...post, id: 'a1' } as never)).rejects.toMatchObject({
    code: 'change_refused',
    messageKey: 'errors.changeRefused',
  });
  await expect(deleteAnnouncement('a1')).rejects.toMatchObject({ code: 'change_refused' });
});

test('a new post that is refused still says "no access"', async () => {
  mockRpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'not allowed' } });
  await expect(saveAnnouncement({ ...post, id: null } as never)).rejects.toMatchObject({
    code: 'not_allowed',
  });
});

test('a missing row (P0002) on an edit is "deleted or changed by someone else"', async () => {
  mockRpc.mockResolvedValue({ data: null, error: { code: 'P0002', message: 'missing' } });
  await expect(deleteAnnouncement('a1')).rejects.toMatchObject({
    code: 'gone',
    messageKey: 'errors.gone',
  });
});

test('an update that matched no row is "gone", and asks for the count', async () => {
  mockResult.mockResolvedValue({ error: null, count: 0 });
  await expect(
    updateAcademicYear('y1', { label: '2026-27', startsOn: '2026-04-01', endsOn: '2027-03-31' }),
  ).rejects.toMatchObject({ code: 'gone' });
  expect(mockUpdate).toHaveBeenCalledWith(expect.anything(), { count: 'exact' });
  await expect(
    saveRoom('b1', 'r1', { name: 'Room 1', capacity: 30, isActive: true }),
  ).rejects.toMatchObject({ code: 'gone' });
});

test('an update that changed a row passes', async () => {
  mockResult.mockResolvedValue({ error: null, count: 1 });
  await expect(
    saveRoom('b1', 'r1', { name: 'Room 1', capacity: 30, isActive: true }),
  ).resolves.toBeUndefined();
});
