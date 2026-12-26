import { r2DeleteDone, sameSecret } from '../../../supabase/functions/_shared/purge';

test('the shared secret must match exactly and not be empty', () => {
  expect(sameSecret('abc', 'abc')).toBe(true);
  expect(sameSecret('abc', 'abd')).toBe(false);
  expect(sameSecret('abc', 'abcd')).toBe(false);
  expect(sameSecret('', '')).toBe(false);
});

test('an R2 delete is done when R2 deleted it or no longer has it', () => {
  expect(r2DeleteDone(204)).toBe(true);
  expect(r2DeleteDone(404)).toBe(true);
  expect(r2DeleteDone(403)).toBe(false);
  expect(r2DeleteDone(500)).toBe(false);
});
