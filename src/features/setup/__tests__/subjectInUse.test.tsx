import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ToastProvider } from '@/components/ui';

import { SubjectsSection } from '../SubjectsSection';

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/setupApi', () => ({
  listSubjects: () =>
    Promise.resolve([
      { id: 's1', branchId: 'b1', name: 'Maths', isActive: true },
      { id: 's2', branchId: 'b1', name: 'Art', isActive: true },
    ]),
  listBatches: () =>
    Promise.resolve([
      { id: 'bt1', branchId: 'b1', name: '10 A', isActive: true, subjectIds: ['s1'] },
      { id: 'bt2', branchId: 'b1', name: '10 Old', isActive: false, subjectIds: ['s2'] },
    ]),
  applySubject: jest.fn(),
}));

const year = {
  id: 'y1',
  label: '2026-27',
  startsOn: '2026-06-01',
  endsOn: '2099-05-31',
  isCurrent: true,
};

async function show() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  await render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <SubjectsSection
          branches={[]}
          branchId="b1"
          multiBranch={false}
          year={year}
          canEditBatches
        />
      </ToastProvider>
    </QueryClientProvider>,
  );
  await screen.findByText('Maths');
}

describe('making a subject inactive', () => {
  it('is blocked, with the reason, while an active batch studies it', async () => {
    await show();
    await fireEvent.press(screen.getByText('Maths'));
    expect(await screen.findByText(/Taught in 1 batch this year \(10 A\)/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Make inactive' })).toBeNull();
  });

  it('is offered when only inactive batches have it', async () => {
    await show();
    await fireEvent.press(screen.getByText('Art'));
    expect(await screen.findByRole('button', { name: 'Make inactive' })).toBeTruthy();
  });
});
