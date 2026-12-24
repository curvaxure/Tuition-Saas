import { isValidUsername, loginEmail, normaliseUsername } from '../username';

describe('usernames', () => {
  it('trims and lower-cases', () => {
    expect(normaliseUsername('  PUN0001 ')).toBe('pun0001');
  });

  it.each(['pun0001', 'T001', 'pun.admin', 'a-b_c', 'Roll-101', 'x'.repeat(30)])(
    'accepts %s',
    (name) => {
      expect(isValidUsername(name)).toBe(true);
    },
  );

  it.each(['', 'ab', 'has space', 'pun/0001', '.pun', 'x'.repeat(31)])('rejects %p', (name) => {
    expect(isValidUsername(name)).toBe(false);
  });

  it('builds the internal login address from the client domain', () => {
    expect(loginEmail(' PUN0001', 'tuition.test')).toBe('pun0001@login.tuition.test');
  });
});
