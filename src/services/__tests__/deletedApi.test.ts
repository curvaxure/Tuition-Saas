import { listDeleted, restoreItem } from '../deletedApi';

const mockRpc = jest.fn();
const mockFrom = jest.fn();

jest.mock('../supabaseClient', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

/** A query builder that resolves to `result` whatever is chained on it. */
function builder(result: unknown) {
  const chain: Record<string, unknown> = {};
  for (const name of ['select', 'eq', 'gt', 'is', 'in', 'order', 'update']) {
    chain[name] = () => chain;
  }
  chain.overrideTypes = () => Promise.resolve(result);
  chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return chain;
}

beforeEach(() => {
  jest.clearAllMocks();
});

test('lists enquiries and notes from deleted_items with people, newest first', async () => {
  mockFrom.mockImplementation((table: string) =>
    builder(
      table === 'profiles'
        ? {
            data: [
              {
                id: 't1',
                role: 'teacher',
                full_name: 'Anil Rao',
                deleted_at: '2026-12-20T10:00:00Z',
              },
            ],
            error: null,
          }
        : { data: [], error: null },
    ),
  );
  mockRpc.mockResolvedValue({
    data: [
      {
        kind: 'enquiry',
        id: 'e1',
        title: 'Riya Shah',
        detail: 'Meera Shah',
        deleted_at: '2026-12-24T10:00:00Z',
      },
      {
        kind: 'note',
        id: 'n1',
        title: 'Light',
        detail: 'Science',
        deleted_at: '2026-12-22T10:00:00Z',
      },
    ],
    error: null,
  });
  const items = await listDeleted('b1', 'Andheri', new Date('2026-12-25T10:00:00Z'));
  expect(mockRpc).toHaveBeenCalledWith('deleted_items', { p_branch: 'b1' });
  expect(items.map((item) => item.key)).toEqual(['enquiry:e1', 'note:n1', 'person:t1']);
  expect(items[0]).toMatchObject({ kind: 'enquiry', name: 'Riya Shah', where: 'Meera Shah' });
});

test('restores an enquiry or a note through restore_item', async () => {
  mockRpc.mockResolvedValue({ error: null });
  await restoreItem({ kind: 'enquiry', id: 'e1' });
  expect(mockRpc).toHaveBeenCalledWith('restore_item', { p_kind: 'enquiry', p_id: 'e1' });
  await restoreItem({ kind: 'note', id: 'n1' });
  expect(mockRpc).toHaveBeenCalledWith('restore_item', { p_kind: 'note', p_id: 'n1' });
});
