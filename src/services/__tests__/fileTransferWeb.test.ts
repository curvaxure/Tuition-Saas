// The browser upload (fileTransfer.web.ts): R2 refusing the PUT is a
// storage failure with its own message, not "You don't have access".
import { putFile } from '../fileTransfer.web';

class FakeXhr {
  static status = 200;
  status = 0;
  upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  open() {}
  setRequestHeader() {}
  send() {
    this.status = FakeXhr.status;
    this.onload?.();
  }
}

beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({ blob: async () => new Blob(['x']) }) as never;
  (global as unknown as { XMLHttpRequest: unknown }).XMLHttpRequest = FakeXhr;
});

it('uploads when R2 answers 200', async () => {
  FakeXhr.status = 200;
  await expect(putFile('https://r2/put', {}, 'blob:x')).resolves.toBeUndefined();
});

it.each([400, 403, 500])('R2 answering %i is storage_failed', async (status) => {
  FakeXhr.status = status;
  await expect(putFile('https://r2/put', {}, 'blob:x')).rejects.toMatchObject({
    code: 'storage_failed',
    messageKey: 'errors.storageFailed',
  });
});
