import { fileTypeOf, formatBytes, isImageType } from '../files';

describe('fileTypeOf', () => {
  it('uses the reported type when it is allowed', () => {
    expect(fileTypeOf('scan', 'application/pdf')).toBe('application/pdf');
  });

  it('falls back to the extension', () => {
    expect(fileTypeOf('photo.JPEG', 'application/octet-stream')).toBe('image/jpeg');
    expect(fileTypeOf('marks.xlsx', null)).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
  });

  it('refuses anything else', () => {
    expect(fileTypeOf('clip.mp4', 'video/mp4')).toBeNull();
    expect(fileTypeOf('noextension', undefined)).toBeNull();
  });
});

it('formats sizes and spots images', () => {
  expect(formatBytes(512)).toBe('512 B');
  expect(formatBytes(820 * 1024)).toBe('820 KB');
  expect(formatBytes(2.4 * 1024 * 1024)).toBe('2.4 MB');
  expect(isImageType('image/webp')).toBe(true);
  expect(isImageType('application/pdf')).toBe(false);
});
