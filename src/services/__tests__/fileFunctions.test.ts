/**
 * @jest-environment node
 */
// The pure parts of sign-file-url (supabase/functions/_shared): the
// Signature V4 presigner, the input schema and the upload check.
import {
  attachmentHeader,
  MAX_FILE_BYTES,
  signFileInput,
  startsLike,
  uploadMatches,
} from '../../../supabase/functions/_shared/files';
import { presignUrl } from '../../../supabase/functions/_shared/r2';

describe('presignUrl', () => {
  it('matches the example in the AWS S3 documentation', async () => {
    const url = await presignUrl({
      method: 'GET',
      endpoint: 'https://examplebucket.s3.amazonaws.com',
      path: 'test.txt',
      region: 'us-east-1',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      expiresIn: 86400,
      now: new Date('2013-05-24T00:00:00Z'),
    });
    expect(url).toBe(
      'https://examplebucket.s3.amazonaws.com/test.txt' +
        '?X-Amz-Algorithm=AWS4-HMAC-SHA256' +
        '&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request' +
        '&X-Amz-Date=20130524T000000Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host' +
        '&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404',
    );
  });

  it('signs the content type of an upload and encodes the key', async () => {
    const url = new URL(
      await presignUrl({
        method: 'PUT',
        endpoint: 'https://acc.r2.cloudflarestorage.com',
        path: 'bucket/b1/logo/a b.png',
        region: 'auto',
        accessKeyId: 'id',
        secretAccessKey: 'secret',
        expiresIn: 600,
        now: new Date('2026-12-11T10:00:00Z'),
        headers: { 'content-type': 'image/png' },
      }),
    );
    expect(url.pathname).toBe('/bucket/b1/logo/a%20b.png');
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe('content-type;host');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('600');
    expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('signFileInput', () => {
  const upload = {
    action: 'upload',
    area: 'logo',
    branch_id: '20000000-0000-4000-8000-00000000000a',
    mime_type: 'image/png',
    size: 1200,
    name: ' logo.png ',
  };

  it('accepts the three actions', () => {
    expect(signFileInput.parse(upload)).toMatchObject({ name: 'logo.png' });
    expect(signFileInput.safeParse({ action: 'confirm', file_id: upload.branch_id }).success).toBe(
      true,
    );
    expect(
      signFileInput.safeParse({ action: 'view', file_id: upload.branch_id, download: true })
        .success,
    ).toBe(true);
  });

  it('lets the organisation logo go without a branch (SQL checks who may)', () => {
    expect(signFileInput.safeParse({ ...upload, area: 'org_logo', branch_id: null }).success).toBe(
      true,
    );
    expect(signFileInput.safeParse({ ...upload, branch_id: 'x' }).success).toBe(false);
  });

  it('refuses sizes over 10 MB, odd areas and unknown actions', () => {
    expect(signFileInput.safeParse({ ...upload, size: MAX_FILE_BYTES + 1 }).success).toBe(false);
    expect(signFileInput.safeParse({ ...upload, area: '../x' }).success).toBe(false);
    expect(signFileInput.safeParse({ action: 'delete', file_id: upload.branch_id }).success).toBe(
      false,
    );
  });
});

describe('uploadMatches', () => {
  it('needs the declared type and a size within the limit', () => {
    expect(uploadMatches('image/png', { size: 10, type: 'image/png' })).toBe(true);
    expect(uploadMatches('image/png', { size: 10, type: 'IMAGE/PNG; charset=x' })).toBe(true);
    expect(uploadMatches('image/png', { size: 10, type: 'text/html' })).toBe(false);
    expect(uploadMatches('image/png', { size: MAX_FILE_BYTES + 1, type: 'image/png' })).toBe(false);
    expect(uploadMatches('image/png', { size: 0, type: 'image/png' })).toBe(false);
  });
});

describe('attachmentHeader', () => {
  it('keeps the original name and a safe fallback', () => {
    expect(attachmentHeader('Notes "ch 1".pdf')).toBe(
      'attachment; filename="Notes _ch 1_.pdf"; filename*=UTF-8\'\'Notes%20%22ch%201%22.pdf',
    );
    expect(attachmentHeader('गणित.pdf')).toContain('filename="____.pdf"');
  });
});

describe('startsLike', () => {
  const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(16).fill(0)]);
  const text = (t: string) => bytes(...Array.from(t, (c) => c.charCodeAt(0)));

  it('accepts real file starts', () => {
    expect(startsLike('image/png', bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe(
      true,
    );
    expect(startsLike('image/jpeg', bytes(0xff, 0xd8, 0xff, 0xe0))).toBe(true);
    expect(
      startsLike('image/webp', bytes(0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50)),
    ).toBe(true);
    expect(startsLike('application/pdf', text('%PDF-1.7'))).toBe(true);
    expect(
      startsLike(
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        bytes(0x50, 0x4b, 0x03, 0x04),
      ),
    ).toBe(true);
    expect(
      startsLike('application/vnd.ms-excel', bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)),
    ).toBe(true);
  });

  it('refuses text or another type under a declared type', () => {
    expect(startsLike('image/png', text('File not found'))).toBe(false);
    expect(startsLike('application/pdf', bytes(0x89, 0x50, 0x4e, 0x47))).toBe(false);
    expect(startsLike('image/gif', text('GIF89a'))).toBe(false);
  });
});
