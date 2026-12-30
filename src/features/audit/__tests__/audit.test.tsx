import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import type { AuditEntry, AuditPage } from '@/services/auditApi';

import { AuditLogScreen, tableLabel, valueText } from '../AuditLogScreen';

const mockList = jest.fn<Promise<AuditPage>, [unknown, number | null]>();

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/auditApi', () => ({
  AUDIT_PAGE: 2,
  listAudit: (filter: unknown, before: number | null) => mockList(filter, before),
  listAuditTables: () => Promise.resolve(['fee_plans', 'rooms']),
}));
jest.mock('@/features/setup/parts', () => ({
  useWorkingBranch: () => ({ branchId: 'br1', branches: [], isSuperAdmin: false, loading: false }),
}));

async function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const entry = (over: Partial<AuditEntry>): AuditEntry => ({
  id: 10,
  occurredAt: '2026-12-11T05:00:00Z',
  actorName: 'Priya Kulkarni',
  tableName: 'rooms',
  rowId: 'r1',
  action: 'update',
  branchName: 'Pune Central',
  changed: ['capacity'],
  before: { capacity: 30, name: 'Room 1' },
  after: { capacity: 35, name: 'Room 1' },
  ...over,
});

test('rows show who changed what; opening one lists the fields; older pages load', async () => {
  mockList.mockImplementation((_filter, before) =>
    Promise.resolve(
      before === null
        ? {
            entries: [
              entry({}),
              entry({
                id: 9,
                action: 'insert',
                actorName: null,
                changed: null,
                before: null,
                after: { name: 'Room 2' },
              }),
            ],
            next: 9,
          }
        : {
            entries: [
              entry({
                id: 8,
                tableName: 'fee_plans',
                action: 'delete',
                changed: null,
                before: { id: 'f1' },
                after: null,
              }),
            ],
            next: null,
          },
    ),
  );
  await wrap(<AuditLogScreen />);
  expect(await screen.findByText('Changed · Rooms')).toBeTruthy();
  expect(screen.getByText('Changed: capacity')).toBeTruthy();
  expect(screen.getByText(/^System ·/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Changed · Rooms'));
  expect(screen.getByText('capacity: 30 → 35')).toBeTruthy();
  await fireEvent.press(screen.getByText('Show older changes'));
  expect(await screen.findByText('Removed · Fee plans')).toBeTruthy();
  await waitFor(() => expect(mockList).toHaveBeenLastCalledWith(expect.anything(), 9));
});

test('labels and values', () => {
  expect(tableLabel('fee_plans')).toBe('Fee plans');
  expect(valueText(null)).toBe('–');
  expect(valueText({ a: 1 })).toBe('{"a":1}');
  expect(valueText('x'.repeat(100))).toHaveLength(80);
});
