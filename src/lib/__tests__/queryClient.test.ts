import { AppError } from '../errors';
import { shouldRetry } from '../queryClient';

describe('shouldRetry', () => {
  it('retries network failures twice', () => {
    expect(shouldRetry(0, new AppError('network'))).toBe(true);
    expect(shouldRetry(1, new AppError('network'))).toBe(true);
    expect(shouldRetry(2, new AppError('network'))).toBe(false);
  });

  it('never retries what will fail again', () => {
    expect(shouldRetry(0, new AppError('not_allowed'))).toBe(false);
    expect(shouldRetry(0, new AppError('not_found'))).toBe(false);
    expect(shouldRetry(0, new AppError('validation'))).toBe(false);
  });
});
