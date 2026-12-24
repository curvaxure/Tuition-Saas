import { homeFor, startFor } from '../roleHome';

describe('homeFor', () => {
  it.each([
    ['student', '/student'],
    ['teacher', '/teacher'],
    ['admin', '/staff'],
    ['super_admin', '/staff'],
  ] as const)('%s goes to %s', (role, home) => {
    expect(homeFor(role)).toBe(home);
  });
});

describe('startFor', () => {
  it('sends a person who must change the password there first', () => {
    expect(startFor({ role: 'student', gate: 'change_password' })).toBe('/change-password');
    expect(startFor({ role: 'admin', gate: 'change_password' })).toBe('/change-password');
  });

  it('sends a student without consent to the consent screen', () => {
    expect(startFor({ role: 'student', gate: 'consent' })).toBe('/consent');
  });

  it('sends everyone else home', () => {
    expect(startFor({ role: 'student', gate: 'ok' })).toBe('/student');
    expect(startFor({ role: 'super_admin', gate: 'ok' })).toBe('/staff');
  });
});
