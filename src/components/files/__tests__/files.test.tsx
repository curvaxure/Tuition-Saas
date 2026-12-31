import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import '@/lib/i18n';
import { AppError } from '@/lib/errors';
import { getFileLink, uploadFile } from '@/services/fileService';
import { pickFile } from '@/services/filePicker';
import { openFile } from '@/services/openFile';

import { FileUploader } from '../FileUploader';
import { FileViewer } from '../FileViewer';

jest.mock('@/services/fileService', () => ({ uploadFile: jest.fn(), getFileLink: jest.fn() }));
jest.mock('@/services/filePicker', () => ({ pickFile: jest.fn() }));
jest.mock('@/services/openFile', () => ({ openFile: jest.fn() }));
let mockOnline = false;
jest.mock('@/services/fileTransfer', () => ({ browserOnline: () => mockOnline }));

const pick = pickFile as jest.Mock;
const upload = uploadFile as jest.Mock;
const link = getFileLink as jest.Mock;
const open = openFile as jest.Mock;
const BRANCH = '20000000-0000-4000-8000-00000000000a';
const logo = { uri: 'file:///logo.png', name: 'logo.png', mimeType: 'image/png', size: 5 };

function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockOnline = false;
});

describe('FileUploader', () => {
  it('uploads the picked file with progress, then hands over the id', async () => {
    pick.mockResolvedValue(logo);
    let report: (fraction: number) => void = () => undefined;
    let finish: (id: string) => void = () => undefined;
    upload.mockImplementation((_file, _target, onProgress: (f: number) => void) => {
      report = onProgress;
      return new Promise((resolve) => (finish = resolve));
    });
    const onUploaded = jest.fn();
    await wrap(
      <FileUploader
        target={{ area: 'logo', branchId: BRANCH }}
        source="images"
        label="Upload logo"
        onUploaded={onUploaded}
      />,
    );
    expect(screen.getByText('JPG, PNG or WebP, up to 10 MB.')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Upload logo' }));
    await screen.findByText('Uploading logo.png');
    expect(pick).toHaveBeenCalledWith('images', ['image/jpeg', 'image/png', 'image/webp']);
    report(0.4);
    await screen.findByText('40%');
    finish('f1');

    await waitFor(() => expect(onUploaded).toHaveBeenCalledWith('f1', logo));
    expect(await screen.findByRole('button', { name: 'Upload logo' })).toBeTruthy();
  });

  it('shows the error and offers to try again', async () => {
    pick.mockResolvedValue(logo);
    upload.mockRejectedValueOnce(new AppError('network')).mockResolvedValueOnce('f2');
    const onUploaded = jest.fn();
    await wrap(
      <FileUploader
        target={{ area: 'logo', branchId: BRANCH }}
        label="Upload logo"
        onUploaded={onUploaded}
      />,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Upload logo' }));
    expect(await screen.findByText(/No internet connection/)).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(onUploaded).toHaveBeenCalledWith('f2', logo));
    expect(pick).toHaveBeenCalledTimes(1);
  });

  it('says the file could not be saved when storage refuses it, and offers a retry', async () => {
    pick.mockResolvedValue(logo);
    upload.mockRejectedValueOnce(new AppError('storage_failed'));
    await wrap(
      <FileUploader
        target={{ area: 'logo', branchId: BRANCH }}
        label="Upload logo"
        onUploaded={jest.fn()}
      />,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Upload logo' }));
    expect(await screen.findByText(/The file couldn't be saved/)).toBeTruthy();
    expect(screen.queryByText(/You don't have access/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('gives the storage message, not "no internet", when a web upload fails while online', async () => {
    mockOnline = true;
    pick.mockResolvedValue(logo);
    upload.mockRejectedValueOnce(new AppError('network'));
    await wrap(
      <FileUploader
        target={{ area: 'logo', branchId: BRANCH }}
        label="Upload logo"
        onUploaded={jest.fn()}
      />,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Upload logo' }));
    expect(await screen.findByText(/The file couldn't be saved/)).toBeTruthy();
    expect(screen.queryByText(/No internet connection/)).toBeNull();
  });

  it('explains a file that is not allowed, without a retry', async () => {
    pick.mockRejectedValue(new AppError('file_type'));
    await wrap(
      <FileUploader
        target={{ area: 'logo', branchId: BRANCH }}
        label="Upload"
        onUploaded={jest.fn()}
      />,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Upload' }));
    expect(await screen.findByText(/This type of file can't be uploaded here/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(upload).not.toHaveBeenCalled();
  });

  it('does nothing when the picker is cancelled', async () => {
    pick.mockResolvedValue(null);
    await wrap(
      <FileUploader
        target={{ area: 'logo', branchId: BRANCH }}
        label="Upload"
        onUploaded={jest.fn()}
      />,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Upload' }));
    await waitFor(() => expect(pick).toHaveBeenCalled());
    expect(upload).not.toHaveBeenCalled();
  });
});

describe('FileViewer', () => {
  it('shows an image inline with its label', async () => {
    link.mockResolvedValue({
      url: 'https://r2/get',
      mimeType: 'image/png',
      name: 'logo.png',
      size: 5,
      expiresAt: 0,
    });
    await wrap(<FileViewer fileId="f1" label="Pune logo" />);
    expect(await screen.findByLabelText('Pune logo')).toBeTruthy();
  });

  it('shows other files as a row that opens them', async () => {
    link.mockResolvedValue({
      url: 'https://r2/get',
      mimeType: 'application/pdf',
      name: 'Chapter 1.pdf',
      size: 2.4 * 1024 * 1024,
      expiresAt: 0,
    });
    open.mockResolvedValue(undefined);
    await wrap(<FileViewer fileId="f2" label="Notes" />);
    fireEvent.press(await screen.findByText('Chapter 1.pdf'));
    expect(screen.getByText('2.4 MB')).toBeTruthy();
    expect(open).toHaveBeenCalledWith('f2');
  });

  it('says when the file is gone', async () => {
    link.mockRejectedValue(new AppError('not_found'));
    await wrap(<FileViewer fileId="f3" label="Notes" />);
    expect(await screen.findByText(/could not be found/)).toBeTruthy();
  });
});
