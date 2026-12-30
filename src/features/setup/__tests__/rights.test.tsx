import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ToastProvider } from '@/components/ui';
import { levelRights, noLevels } from '@/lib/staffLevels';

import { RoomsSection } from '../RoomsSection';
import { SetupRightsProvider, type SetupRights } from '../rights';

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/setupApi', () => ({
  listRooms: () =>
    Promise.resolve([{ id: 'r1', branchId: 'b1', name: 'Room 1', capacity: 30, isActive: true }]),
  saveRoom: jest.fn(),
}));

async function show(rights: SetupRights) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  await render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <SetupRightsProvider value={rights}>
          <RoomsSection branchId="b1" />
        </SetupRightsProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
  await screen.findByText('Room 1');
}

async function openRoom() {
  await fireEvent.press(screen.getByText('Room 1'));
  await screen.findByText('30');
}

describe('setup actions follow the Setup level', () => {
  it('View (or None): no add, edit or make inactive', async () => {
    await show({ edit: false, full: false });
    expect(screen.queryByRole('button', { name: 'Add room' })).toBeNull();
    await openRoom();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Make inactive' })).toBeNull();
  });

  it('Edit: add and change, but not make inactive', async () => {
    await show({ edit: true, full: false });
    expect(screen.getByRole('button', { name: 'Add room' })).toBeTruthy();
    await openRoom();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Make inactive' })).toBeNull();
  });

  it('Full: also make inactive', async () => {
    await show({ edit: true, full: true });
    await openRoom();
    expect(screen.getByRole('button', { name: 'Make inactive' })).toBeTruthy();
  });
});

describe('levelRights', () => {
  it('reads the level for office staff, Full for the Centre head, none for others', () => {
    const levels = { ...noLevels(), setup: 1 as const, timetable: 2 as const };
    expect(levelRights('admin', levels, 'setup')).toEqual({ view: true, edit: false, full: false });
    expect(levelRights('admin', levels, 'timetable')).toEqual({
      view: true,
      edit: true,
      full: false,
    });
    expect(levelRights('admin', levels, 'students').view).toBe(false);
    expect(levelRights('super_admin', noLevels(), 'setup').full).toBe(true);
    expect(levelRights('teacher', levels, 'timetable').view).toBe(false);
  });
});
