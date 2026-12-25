import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { ContentItem } from '@/services/contentApi';

import { TeacherNoteEditor } from '../TeacherNoteEditor';

const mockSave = jest.fn().mockResolvedValue('n1');
const mockDelete = jest.fn().mockResolvedValue(undefined);

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/contentApi', () => ({
  saveNote: (input: unknown) => mockSave(input),
  deleteContent: (kind: string, id: string) => mockDelete(kind, id),
}));
jest.mock('@/services/filePicker', () => ({ pickFile: jest.fn() }));
jest.mock('@/services/fileService', () => ({ uploadFile: jest.fn() }));

async function wrap(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

const target = { branchId: 'br1', batchId: 'b1', subjectId: 's1' };

const note: ContentItem = {
  kind: 'note',
  id: 'n1',
  title: 'Quadratic equations, part 2',
  body: '',
  youtubeId: null,
  fileId: 'f1',
  fileName: 'Quadratics 2.pdf',
  fileMime: 'application/pdf',
  fileSize: 1468006,
  lectureId: null,
  lectureStartsAt: null,
  authorName: 'Meera Rao',
  createdAt: '2026-12-15T10:00:00Z',
  updatedAt: '2026-12-15T10:00:00Z',
  canEdit: true,
};

describe('TeacherNoteEditor (canvas T-ContentItem)', () => {
  beforeEach(() => {
    mockSave.mockClear();
    mockDelete.mockClear();
  });

  it('asks for a file before saving a new note', async () => {
    await wrap(
      <TeacherNoteEditor target={target} item={null} className="9A · Maths" onDone={jest.fn()} />,
    );
    expect(screen.getByText('Note · 9A · Maths')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Chapter 4 summary');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Add a file first.')).toBeTruthy();
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('shows the file large, saves, and deletes after asking', async () => {
    const onDone = jest.fn();
    await wrap(
      <TeacherNoteEditor target={target} item={note} className="9A · Maths" onDone={onDone} />,
    );
    expect(screen.getByLabelText('Quadratics 2.pdf, PDF · 1.4 MB')).toBeTruthy();
    expect(screen.getByText('Replace file')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(mockSave).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'n1', fileId: 'f1', title: 'Quadratic equations, part 2' }),
      ),
    );
    await fireEvent.press(screen.getByRole('button', { name: /Delete note/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith('note', 'n1'));
  });
});
