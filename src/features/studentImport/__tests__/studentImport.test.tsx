import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import type { CheckedRow, ImportResult } from '@/services/studentImportApi';

import { StudentImport, importInTurns, importable } from '../StudentImport';

const mockPick = jest.fn();
const mockCheck = jest.fn();
const mockImport = jest.fn();
const mockTemplate = jest.fn();
const mockOpenLink = jest.fn();

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/studentImportApi', () => ({
  IMPORT_BATCH: 25,
  pickSheet: () => mockPick(),
  checkSheet: (...a: unknown[]) => mockCheck(...a),
  importRows: (rows: unknown) => mockImport(rows),
  templateLink: () => mockTemplate(),
}));
jest.mock('@/services/openFile', () => ({
  openLink: (load: () => Promise<string>) => mockOpenLink(load),
}));

function row(n: number, problems: CheckedRow['problems'] = []): CheckedRow {
  return {
    row: n,
    name: `Student ${n}`,
    className: 'Class 9',
    batchName: '9 Morning',
    batchId: problems.length ? null : 'b9',
    branchId: problems.length ? null : 'br1',
    username: `s${n}`,
    parentName: '',
    parentPhone: '9876543210',
    feesDuePaise: null,
    problems,
  };
}

async function show(branchId?: string, onImported?: (n: number) => void) {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  await render(
    <QueryClientProvider client={client}>
      <StudentImport branchId={branchId} onImported={onImported} />
    </QueryClientProvider>,
  );
}

describe('student import helpers', () => {
  it('keeps rows without problems and sends them in turns of 25', async () => {
    const rows = Array.from({ length: 60 }, (_, i) => row(i + 2));
    expect(importable([row(2), row(3, [{ code: 'name_missing' }])])).toHaveLength(1);
    const progress: number[] = [];
    const send = jest.fn(async (part: CheckedRow[]): Promise<ImportResult[]> =>
      part.map((r) => ({ row: r.row, ok: true, username: r.username })),
    );
    const results = await importInTurns(rows, (n) => progress.push(n), send);
    expect(send).toHaveBeenCalledTimes(3);
    expect(progress).toEqual([25, 50, 60]);
    expect(results).toHaveLength(60);
  });
});

describe('StudentImport', () => {
  beforeEach(() => jest.clearAllMocks());

  it('downloads the template', async () => {
    mockOpenLink.mockResolvedValue(undefined);
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Download Excel template' }));
    await waitFor(() => expect(mockOpenLink).toHaveBeenCalled());
  });

  it('checks the sheet, lists problems and imports the good rows', async () => {
    const onImported = jest.fn();
    mockPick.mockResolvedValue({ name: 'students-2026.xlsx', base64: 'AA==' });
    mockCheck.mockResolvedValue([
      row(2),
      row(3, [{ code: 'parent_phone_missing' }]),
      row(4, [{ code: 'roll_repeated', otherRow: 2 }]),
      row(5),
    ]);
    mockImport.mockResolvedValue([
      { row: 2, ok: true, username: 's2' },
      { row: 5, ok: true, username: 's5', feeNotSaved: 'batch_fee_missing' },
    ]);
    await show('br1', onImported);
    await fireEvent.press(screen.getByRole('button', { name: 'Upload your filled sheet' }));

    expect(await screen.findByText('students-2026.xlsx')).toBeTruthy();
    expect(mockCheck).toHaveBeenCalledWith({ name: 'students-2026.xlsx', base64: 'AA==' }, 'br1');
    expect(screen.getByText('4 rows read')).toBeTruthy();
    expect(screen.getByText('2 rows need a look')).toBeTruthy();
    expect(
      screen.getByText('Row 3: parent phone missing · Row 4: same roll number as row 2'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Import 2 students' }));
    expect(await screen.findByText('2 students imported')).toBeTruthy();
    expect(mockImport).toHaveBeenCalledWith([
      expect.objectContaining({ row: 2 }),
      expect.objectContaining({ row: 5 }),
    ]);
    expect(onImported).toHaveBeenCalledWith(2);
    expect(screen.getByText('2 rows were not imported')).toBeTruthy();
    expect(screen.getByText(/Fees due not saved for 1 student/)).toBeTruthy();
  });

  it('says when nothing can be imported', async () => {
    mockPick.mockResolvedValue({ name: 'bad.csv', base64: 'AA==' });
    mockCheck.mockResolvedValue([row(2, [{ code: 'batch_not_found' }])]);
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Upload your filled sheet' }));
    expect(
      await screen.findByText('No rows can be imported yet. Fix the sheet and upload it again.'),
    ).toBeTruthy();
    expect(screen.getByText('Row 2: batch “9 Morning” not found')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Import / })).toBeNull();
  });

  it('does nothing when the picker is cancelled', async () => {
    mockPick.mockResolvedValue(null);
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Upload your filled sheet' }));
    await waitFor(() => expect(mockPick).toHaveBeenCalled());
    expect(mockCheck).not.toHaveBeenCalled();
    expect(screen.getByText('2. Upload your filled sheet')).toBeTruthy();
  });
});
