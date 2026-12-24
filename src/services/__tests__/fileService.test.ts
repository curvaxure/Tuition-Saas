import { AppError } from '@/lib/errors';

import { checkFile, getFileLink, uploadFile } from '../fileService';
import { putFile } from '../fileTransfer';
import { invokeFunction } from '../functions';

jest.mock('../functions', () => ({ invokeFunction: jest.fn() }));
jest.mock('../fileTransfer', () => ({ putFile: jest.fn() }));

const invoke = invokeFunction as jest.Mock;
const put = putFile as jest.Mock;
const BRANCH = '20000000-0000-4000-8000-00000000000a';

let putStatus = 200;

beforeEach(() => {
  jest.clearAllMocks();
  putStatus = 200;
  put.mockImplementation(
    async (_url: string, _headers: unknown, _uri: string, onProgress?: (f: number) => void) => {
      onProgress?.(0.5);
      if (putStatus !== 200) throw new AppError('unknown');
    },
  );
});

const logo = { uri: 'file:///logo.png', name: 'logo.png', mimeType: 'image/png', size: 5 };

describe('uploadFile', () => {
  it('signs, uploads to R2, then confirms', async () => {
    invoke
      .mockResolvedValueOnce({
        file_id: 'f1',
        url: 'https://r2/put',
        headers: { 'Content-Type': 'image/png' },
      })
      .mockResolvedValueOnce({ file_id: 'f1', size: 5 });
    const progress = jest.fn();

    await expect(uploadFile(logo, { area: 'logo', branchId: BRANCH }, progress)).resolves.toBe(
      'f1',
    );

    expect(invoke).toHaveBeenNthCalledWith(1, 'sign-file-url', {
      action: 'upload',
      area: 'logo',
      branch_id: BRANCH,
      mime_type: 'image/png',
      size: 5,
      name: 'logo.png',
    });
    expect(put).toHaveBeenCalledWith(
      'https://r2/put',
      { 'Content-Type': 'image/png' },
      'file:///logo.png',
      progress,
    );
    expect(invoke).toHaveBeenNthCalledWith(2, 'sign-file-url', {
      action: 'confirm',
      file_id: 'f1',
    });
    expect(progress.mock.calls).toEqual([[0.5], [1]]);
  });

  it('does not confirm when R2 refuses the upload', async () => {
    invoke.mockResolvedValueOnce({ file_id: 'f1', url: 'https://r2/put', headers: {} });
    putStatus = 403;
    await expect(uploadFile(logo, { area: 'logo', branchId: BRANCH })).rejects.toBeInstanceOf(
      AppError,
    );
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it('checks type and size before asking the server', async () => {
    await expect(
      uploadFile(
        { ...logo, name: 'notes.pdf', mimeType: 'application/pdf' },
        { area: 'logo', branchId: BRANCH, types: ['image/png'] },
      ),
    ).rejects.toMatchObject({ code: 'file_type' });
    expect(invoke).not.toHaveBeenCalled();
  });
});

describe('checkFile', () => {
  it('refuses files over 10 MB', () => {
    expect(() => checkFile({ ...logo, size: 10 * 1024 * 1024 + 1 })).toThrow(
      expect.objectContaining({ code: 'file_too_large' }),
    );
  });
});

describe('getFileLink', () => {
  it('returns the link with when it expires', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(1000);
    invoke.mockResolvedValueOnce({
      url: 'https://r2/get',
      mime_type: 'image/png',
      name: 'logo.png',
      size: 5,
      expires_in: 600,
    });
    await expect(getFileLink('f1')).resolves.toEqual({
      url: 'https://r2/get',
      mimeType: 'image/png',
      name: 'logo.png',
      size: 5,
      expiresAt: 601000,
    });
    expect(invoke).toHaveBeenCalledWith('sign-file-url', {
      action: 'view',
      file_id: 'f1',
      download: false,
    });
  });
});
