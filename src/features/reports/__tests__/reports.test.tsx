import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import { levelsFromSwitches } from '@/lib/staffLevels';
import type { ReportRows } from '@/services/reportsApi';

import { periodProblem, ReportsScreen } from '../ReportsScreen';
import { cellText, summarise, visibleColumns } from '../reportTable';

const mockFetch = jest.fn();
const mockExport = jest.fn();
const mockOpen = jest.fn(async (load: () => Promise<string>) => {
  await load();
});
let mockPermissions: ('reports' | 'fees')[] = ['reports', 'fees'];
const mockLevels = () => levelsFromSwitches(mockPermissions);

jest.mock('expo-constants', () => ({ expoConfig: { name: 'Demo Tuition' } }));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/openFile', () => ({
  openLink: (load: () => Promise<string>) => mockOpen(load),
}));
jest.mock('@/services/reportsApi', () => ({
  ...jest.requireActual('@/services/reportsApi'),
  fetchReport: (...args: unknown[]) => mockFetch(...args),
  exportReport: (input: unknown) => mockExport(input),
}));
jest.mock('@/features/setup/parts', () => ({
  useWorkingBranch: () => ({
    branchId: 'br1',
    isSuperAdmin: false,
    branches: [{ id: 'br1', name: 'Pune Central' }],
    loading: false,
  }),
}));
jest.mock('@/features/shell/queries', () => ({
  useAcademicYears: () => ({ data: [{ id: 'y1', label: '2026-27', isCurrent: true }] }),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: {
        userId: 'a1',
        profile: { role: 'admin', permissions: mockPermissions, levels: mockLevels() },
      },
    },
  }),
}));

async function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

const payment = (
  over: Partial<ReportRows['fee_collection'][number]> = {},
): ReportRows['fee_collection'][number] => ({
  paid_on: '2026-12-02',
  entry: 'Payment',
  branch_name: 'Pune Central',
  receipt_number: 'PUN/2026-27/0012',
  full_name: 'Diya Shah',
  admission_no: 'PUNE26002',
  batch_name: '10 CBSE Morning',
  mode: 'upi',
  reference: 'UPI 4411',
  amount_paise: 1500000,
  received_by: 'Priya Kulkarni',
  ...over,
});

beforeEach(() => {
  mockPermissions = ['reports', 'fees'];
  mockFetch.mockReset();
  mockExport.mockReset();
  mockOpen.mockClear();
});

describe('summaries', () => {
  it('fee collection: net of cancellations and refunds, payments, modes', () => {
    const figures = summarise('fee_collection', [
      payment(),
      payment({ mode: 'cash', amount_paise: 500000 }),
      payment({ entry: 'Cancelled', mode: 'cash', amount_paise: -500000 }),
      payment({ entry: 'Refund', amount_paise: -200000 }),
    ]);
    expect(figures).toEqual([
      { key: 'collected', value: '₹13,000' },
      { key: 'payments', value: '2' },
      { key: 'reversals', value: '1' },
      { key: 'refunds', value: '₹2,000' },
      { key: 'mode_upi', value: '₹13,000' },
    ]);
  });

  it('attendance: weighted by lectures, and who is below 75%', () => {
    const row = (lectures: number, present: number, late: number, percent: number) => ({
      branch_name: 'P',
      batch_name: 'B',
      full_name: 'S',
      admission_no: 'A',
      lectures,
      present,
      late,
      absent: lectures - present - late,
      percent,
      on_leave: 0,
    });
    expect(summarise('attendance', [row(10, 9, 1, 100), row(30, 15, 0, 50)])).toEqual([
      { key: 'students', value: '2' },
      { key: 'attended', value: '62.5%' },
      { key: 'below75', value: '1' },
    ]);
  });

  it('class performance: averages weighted by who sat the paper', () => {
    const row = (appeared: number, average: number, pass: number) => ({
      branch_name: 'P',
      batch_name: 'B',
      exam_name: 'Mid-term',
      starts_on: '2026-10-01',
      subject_name: 'Maths',
      max_marks: 80,
      appeared,
      absent: 0,
      average_percent: average,
      highest_percent: 90,
      lowest_percent: 30,
      pass_percent: pass,
    });
    expect(summarise('class_performance', [row(10, 60, 80), row(30, 80, 100)])).toEqual([
      { key: 'papers', value: '2' },
      { key: 'average', value: '75.0%' },
      { key: 'passRate', value: '95.0%' },
    ]);
  });

  it('teachers: same-day marking weighted by lectures, homework on average', () => {
    // SQL returns null where there is nothing to measure (the generated
    // types do not say so).
    const row = (lectures: number, onTime: number | null, completion: number | null) =>
      ({
        branch_name: 'P',
        teacher_name: 'T',
        lectures,
        marked_percent: onTime,
        on_time_percent: onTime,
        papers: 0,
        average_percent: null,
        pass_percent: null,
        assignments: completion === null ? 0 : 2,
        completion_percent: completion,
      }) as unknown as ReportRows['teacher_performance'][number];
    expect(
      summarise('teacher_performance', [row(10, 100, 80), row(30, 50, null), row(0, null, 60)]),
    ).toEqual([
      { key: 'teachers', value: '3' },
      { key: 'markedOnTime', value: '62.5%' },
      { key: 'completion', value: '70.0%' },
    ]);
  });

  it('puts the minus before the rupee sign', () => {
    const amount = visibleColumns('fee_collection', false).find((c) => c.key === 'amount_paise')!;
    expect(cellText(amount, -250000)).toBe('-₹2,500');
  });

  it('shows the branch column only across all branches', () => {
    expect(visibleColumns('dues', false).map((c) => c.key)).not.toContain('branch_name');
    expect(visibleColumns('dues', true)[0]?.key).toBe('branch_name');
  });
});

describe('periodProblem', () => {
  it('needs both dates, forwards, at most a year', () => {
    expect(periodProblem('2026-12-01', '2026-12-13')).toBeNull();
    expect(periodProblem('', '2026-12-13')).toBe('reports.periodMissing');
    expect(periodProblem('2026-12-13', '2026-12-01')).toBe('reports.periodBackwards');
    expect(periodProblem('2025-06-01', '2026-12-13')).toBe('reports.periodTooLong');
  });
});

describe('ReportsScreen', () => {
  it('shows fee collection with its figures and rows, and downloads Excel', async () => {
    mockFetch.mockResolvedValue([payment()]);
    mockExport.mockResolvedValue({ url: 'https://r2.example/x.xlsx', name: 'x.xlsx', rows: 1 });
    await wrap(<ReportsScreen />);
    expect(await screen.findByText('Diya Shah')).toBeTruthy();
    expect(screen.getByText('Collected')).toBeTruthy();
    expect(screen.getAllByText('₹15,000').length).toBeGreaterThan(0);
    expect(mockFetch.mock.calls[0]?.[0]).toBe('fee_collection');
    expect(mockFetch.mock.calls[0]?.[1]).toMatchObject({ branchId: 'br1', yearId: null });

    fireEvent.press(screen.getByRole('button', { name: 'Download Excel' }));
    await waitFor(() => expect(mockExport).toHaveBeenCalled());
    expect(mockExport.mock.calls[0]?.[0]).toMatchObject({
      report: 'fee_collection',
      format: 'xlsx',
      orgName: 'Demo Tuition',
    });
    expect(mockExport.mock.calls[0]?.[0].subtitle).toMatch(/^Pune Central · /);
    expect(mockOpen).toHaveBeenCalled();
  });

  it('warns when the figures cover only the first rows', async () => {
    mockFetch.mockResolvedValue(Array.from({ length: 5000 }, () => payment()));
    await wrap(<ReportsScreen />);
    expect(
      await screen.findByText(
        'These figures cover only the first 5000 rows. Download the Excel file for the whole period.',
      ),
    ).toBeTruthy();
  });

  it('switches to a year report', async () => {
    mockFetch.mockResolvedValue([]);
    await wrap(<ReportsScreen />);
    fireEvent.press(await screen.findByRole('tab', { name: 'Class performance' }));
    await waitFor(() =>
      expect(mockFetch.mock.calls.some((call) => call[0] === 'class_performance')).toBe(true),
    );
    expect(await screen.findByText('Nothing to show for this choice.')).toBeTruthy();
    expect(screen.getByText(/Year 2026-27/)).toBeTruthy();
  });

  it('hides the money reports without the Fees switch', async () => {
    mockPermissions = ['reports'];
    mockFetch.mockResolvedValue([]);
    await wrap(<ReportsScreen />);
    expect(await screen.findByRole('tab', { name: 'Attendance' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Dues' })).toBeNull();
    expect(mockFetch.mock.calls[0]?.[0]).toBe('attendance');
  });

  it('explains when Reports is at None', async () => {
    mockPermissions = ['fees'];
    await wrap(<ReportsScreen />);
    expect(screen.getByText(/need Reports and exports at View or more/)).toBeTruthy();
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
