import { tidyUploads, type AuditEntry } from '../auditApi';

jest.mock('../supabaseClient', () => ({ supabase: {} }));

const row = (over: Partial<AuditEntry>): AuditEntry => ({
  id: 1,
  occurredAt: '2026-12-30T15:00:00Z',
  actorName: 'QA Test Teacher',
  tableName: 'files',
  rowId: 'f1',
  action: 'insert',
  branchName: 'Pune Central',
  changed: null,
  before: null,
  after: { id: 'f1', status: 'pending' },
  ...over,
});

describe('tidyUploads', () => {
  it('leaves out uploads that never finished', () => {
    expect(tidyUploads([row({})])).toEqual([]);
    expect(
      tidyUploads([
        row({ action: 'delete', before: { id: 'f1', status: 'pending' }, after: null }),
      ]),
    ).toEqual([]);
    expect(
      tidyUploads([
        row({
          action: 'update',
          changed: ['size_bytes'],
          before: { status: 'pending', size_bytes: 1 },
          after: { status: 'pending', size_bytes: 2 },
        }),
      ]),
    ).toEqual([]);
  });

  it('shows a confirmed upload as the file being added', () => {
    const [shown] = tidyUploads([
      row({
        action: 'update',
        changed: ['status'],
        before: { id: 'f1', status: 'pending' },
        after: { id: 'f1', status: 'ready' },
      }),
    ]);
    expect(shown).toMatchObject({
      action: 'insert',
      changed: null,
      before: null,
      after: { id: 'f1', status: 'ready' },
    });
  });

  it('keeps every other row as it is', () => {
    const rooms = row({ tableName: 'rooms', after: { status: 'pending' } });
    const removed = row({
      action: 'delete',
      before: { id: 'f1', status: 'ready' },
      after: null,
    });
    expect(tidyUploads([rooms, removed])).toEqual([rooms, removed]);
  });
});
