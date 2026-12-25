import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';

import { AssignmentEditor } from '../AssignmentEditor';

const mockSave = jest.fn().mockResolvedValue('a1');
const mockDelete = jest.fn().mockResolvedValue(undefined);
const mockPick = jest.fn();
const mockUpload = jest.fn().mockResolvedValue('file-9');

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/assignmentsApi', () => ({
  saveAssignment: (input: unknown) => mockSave(input),
  deleteAssignment: (id: string) => mockDelete(id),
}));
jest.mock('@/services/filePicker', () => ({
  pickFile: (...a: unknown[]) => mockPick(...a),
}));
jest.mock('@/services/fileService', () => ({
  uploadFile: (...a: unknown[]) => mockUpload(...a),
}));

async function wrap(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

const target = { branchId: 'br1', batchId: 'b1', subjectId: 's1' };

describe('AssignmentEditor (canvas T-AssignmentNew)', () => {
  beforeEach(() => {
    mockSave.mockClear();
    mockDelete.mockClear();
  });

  it('posts with the file attached and no late answers', async () => {
    const onDone = jest.fn();
    mockPick.mockResolvedValueOnce({
      uri: 'file://w5.pdf',
      name: 'Worksheet 5.pdf',
      size: 430080,
      mimeType: 'application/pdf',
    });
    await wrap(
      <AssignmentEditor
        target={target}
        row={null}
        onDone={onDone}
        batchName="9A"
        subjectName="Maths"
      />,
    );
    expect(screen.getByText('New assignment')).toBeTruthy();
    // The head and the "Give to" chip.
    expect(screen.getAllByText('9A · Maths')).toHaveLength(2);
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Worksheet 5');
    await fireEvent.press(screen.getByRole('button', { name: /Attach a file/ }));
    expect(await screen.findByText('Worksheet 5.pdf')).toBeTruthy();
    expect(screen.getByText('PDF · 420 KB')).toBeTruthy();
    await fireEvent.press(screen.getByRole('switch', { name: 'Take late answers' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Post' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    const input = mockSave.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(input).toMatchObject({
      id: null,
      batchId: 'b1',
      title: 'Worksheet 5',
      fileId: 'file-9',
    });
    // Late answers off: turn-ins close at the due time.
    expect(input.closesAt).toBe(input.dueAt);
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it('changes one in place and deletes after asking', async () => {
    const onDone = jest.fn();
    await wrap(
      <AssignmentEditor
        target={target}
        row={{
          id: 'a1',
          title: 'Worksheet 1',
          instructions: '',
          dueAt: '2026-12-27T15:30:00Z',
          closesAt: null,
          maxMarks: 20,
          fileId: null,
          fileName: null,
          fileSize: null,
        }}
        onDone={onDone}
      />,
    );
    expect(screen.getByText('Change assignment')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /Delete assignment/ }));
    expect(screen.getByText(/Delete “Worksheet 1”\?/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith('a1'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });
});
