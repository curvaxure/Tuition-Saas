import { toChangeError } from '../errors';

// Edits and deletes of an item the person had open (lib/errors.ts).
describe('toChangeError', () => {
  it.each([
    [{ code: 'PGRST116' }, 'gone', 'errors.gone'],
    [{ code: 'P0002' }, 'gone', 'errors.gone'],
    [{ code: '42501', message: 'not allowed' }, 'change_refused', 'errors.changeRefused'],
    [{ code: '23514', hint: 'past_year' }, 'past_year', 'errors.pastYear'],
    [{ code: '23505' }, 'conflict', 'errors.conflict'],
  ])('maps %p to %s', (input, code, messageKey) => {
    const error = toChangeError(input);
    expect(error.code).toBe(code);
    expect(error.messageKey).toBe(messageKey);
  });
});
