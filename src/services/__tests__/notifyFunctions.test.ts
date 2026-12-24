// Pure parts of the Unit 12 Edge Functions (supabase/functions/_shared).
import {
  appNameFrom,
  escapeHtml,
  loginDetailsEmail,
  notificationEmail,
  resetEmail,
} from '../../../supabase/functions/_shared/email';
import { isExpoToken, pushTitle, readTickets } from '../../../supabase/functions/_shared/push';
import { requestResetInput, resetLink } from '../../../supabase/functions/_shared/reset';

describe('email', () => {
  it('takes the app name from the sender', () => {
    expect(appNameFrom('Demo Tuition <noreply@mail-staging.example.com>')).toBe('Demo Tuition');
    expect(appNameFrom('"Sharma Classes" <a@b.c>')).toBe('Sharma Classes');
    expect(appNameFrom('noreply@b.c')).toBe('');
  });

  it('escapes HTML', () => {
    expect(escapeHtml(`<b>"Riya" & 'Kabir'</b>`)).toBe(
      '&lt;b&gt;&quot;Riya&quot; &amp; &#39;Kabir&#39;&lt;/b&gt;',
    );
  });

  it('builds the login details email for a parent', () => {
    const email = loginDetailsEmail('Demo Tuition', 'parent@example.test', {
      fullName: 'Riya <Sharma>',
      username: 'PUNE26001',
      password: 'Ab3$efgh',
      isStudent: true,
    });
    expect(email.subject).toBe('Demo Tuition: login details');
    expect(email.text).toContain("Riya <Sharma>'s login details");
    expect(email.text).toContain('Temporary password: Ab3$efgh');
    expect(email.html).toContain('Riya &lt;Sharma&gt;&#39;s');
    expect(email.html).not.toContain('<Sharma>');
  });

  it('builds the reset email with the link as button and text', () => {
    const email = resetEmail('Demo Tuition', 'a@b.c', {
      fullName: 'Priya',
      username: 'priya.k',
      link: 'https://app.example.com/reset-password?token_hash=abc&type=recovery',
    });
    expect(email.text).toContain(
      'Choose a new password: https://app.example.com/reset-password?token_hash=abc&type=recovery',
    );
    expect(email.html).toContain(
      'href="https://app.example.com/reset-password?token_hash=abc&amp;type=recovery"',
    );
  });

  it("starts a student's notification subject with their name", () => {
    expect(
      notificationEmail('X', 'a@b.c', {
        firstName: 'Riya',
        title: 'Lecture cancelled',
        body: 'b',
        isStudent: true,
      }).subject,
    ).toBe('Riya: Lecture cancelled');
    expect(
      notificationEmail('X', 'a@b.c', {
        firstName: 'Priya',
        title: 'Leave request',
        body: 'b',
        isStudent: false,
      }).subject,
    ).toBe('Leave request');
  });
});

describe('push', () => {
  it('knows Expo tokens', () => {
    expect(isExpoToken('ExponentPushToken[abc123]')).toBe(true);
    expect(isExpoToken('ExpoPushToken[abc]')).toBe(true);
    expect(isExpoToken('{"endpoint":"https://fcm.googleapis.com"}')).toBe(false);
  });

  it("puts a student's first name first", () => {
    expect(pushTitle('Lecture cancelled', 'Riya', true)).toBe('Riya: Lecture cancelled');
    expect(pushTitle('Leave request', 'Priya', false)).toBe('Leave request');
  });

  it('reads tickets: delivered, dead devices, errors', () => {
    expect(
      readTickets(
        ['a', 'b', 'c'],
        [
          { status: 'ok' },
          { status: 'error', details: { error: 'DeviceNotRegistered' } },
          { status: 'error', message: 'Too big' },
        ],
      ),
    ).toEqual({ delivered: true, dead: ['b'], error: 'Too big' });
  });
});

describe('reset', () => {
  it('builds the link to the app', () => {
    expect(resetLink('http://localhost:8081/', 'a+b/c')).toBe(
      'http://localhost:8081/reset-password?token_hash=a%2Bb%2Fc&type=recovery',
    );
    expect(() => resetLink('', 'x')).toThrow();
  });

  it('needs a username', () => {
    expect(requestResetInput.safeParse({ username: ' priya.k ', centre: 'Demo' }).success).toBe(
      true,
    );
    expect(requestResetInput.safeParse({ username: 'ab', centre: 'demo' }).success).toBe(false);
    expect(requestResetInput.safeParse({ username: 'priya.k' }).success).toBe(false);
  });
});
