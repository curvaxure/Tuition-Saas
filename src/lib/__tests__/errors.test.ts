import { AppError, toAppError } from '../errors';

describe('toAppError', () => {
  it.each([
    [
      { code: 'invalid_credentials', status: 400 },
      'invalid_credentials',
      'errors.invalidCredentials',
    ],
    [{ code: 'over_request_rate_limit', status: 429 }, 'rate_limited', 'errors.rateLimited'],
    [{ status: 429 }, 'rate_limited', 'errors.rateLimited'],
    [{ code: '42501', message: 'permission denied' }, 'not_allowed', 'errors.notAllowed'],
    [{ code: 'PGRST116' }, 'not_found', 'errors.notFound'],
    [{ code: '23505' }, 'conflict', 'errors.conflict'],
    [{ code: '23514' }, 'validation', 'errors.validation'],
    [{ code: '23514', hint: 'past_year' }, 'past_year', 'errors.pastYear'],
    [{ code: '23P01' }, 'overlap', 'errors.overlap'],
    [{ code: 'same_password', status: 422 }, 'same_password', 'errors.samePassword'],
    [{ code: 'weak_password', status: 422 }, 'weak_password', 'errors.weakPassword'],
    [
      { code: 'weak_password', status: 422, reasons: ['characters'] },
      'weak_password_characters',
      'errors.weakPasswordCharacters',
    ],
    [
      { code: 'weak_password', status: 422, reasons: ['length'] },
      'weak_password_length',
      'errors.weakPasswordLength',
    ],
    [
      { code: 'weak_password', status: 422, reasons: ['pwned'] },
      'weak_password_pwned',
      'errors.weakPasswordPwned',
    ],
    [{ code: 'reauthentication_needed', status: 400 }, 'session_expired', 'errors.sessionExpired'],
    [{ code: 'constructor' }, 'unknown', 'errors.somethingWentWrong'],
    [{ name: 'AuthRetryableFetchError', status: 0 }, 'network', 'errors.network'],
    [new TypeError('Network request failed'), 'network', 'errors.network'],
    [new Error('boom'), 'unknown', 'errors.somethingWentWrong'],
    ['not an object', 'unknown', 'errors.somethingWentWrong'],
  ])('maps %p to %s', (input, code, messageKey) => {
    const error = toAppError(input);
    expect(error).toBeInstanceOf(AppError);
    expect(error.code).toBe(code);
    expect(error.messageKey).toBe(messageKey);
  });

  it('keeps an AppError as it is', () => {
    const original = new AppError('account_inactive');
    expect(toAppError(original)).toBe(original);
  });

  it('never exposes the raw message as the message key', () => {
    expect(toAppError({ code: 'XX000', message: 'secret table name' }).messageKey).toBe(
      'errors.somethingWentWrong',
    );
  });
});
