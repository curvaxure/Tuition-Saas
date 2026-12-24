// The pure parts of create-parent-login (supabase/functions/_shared/parents.ts)
// and the PIN kept on the device.
import {
  createParentArgs,
  createParentLoginInput,
} from '../../../supabase/functions/_shared/parents';
import * as parentPin from '../parentPin';

const mockVault = new Map<string, string>();
jest.mock('../sessionStorage', () => ({
  vaultStorage: {
    getItem: (key: string) => Promise.resolve(mockVault.get(key) ?? null),
    setItem: (key: string, value: string) => Promise.resolve(void mockVault.set(key, value)),
    removeItem: (key: string) => Promise.resolve(void mockVault.delete(key)),
  },
}));

const STUDENT = '10000000-0000-4000-8000-000000000005';

describe('create-parent-login input', () => {
  it('takes a parent with optional phone and email', () => {
    const parsed = createParentLoginInput.parse({
      student_id: STUDENT,
      username: ' meera.s ',
      full_name: ' Meera Shah ',
      relation: 'mother',
      contact_phone: '',
      contact_email: 'meera@example.com',
    });
    expect(parsed.username).toBe('meera.s');
    expect(parsed.contact_phone).toBeUndefined();
    expect(createParentArgs(parsed, 'u-1')).toEqual({
      p_user_id: 'u-1',
      p_username: 'meera.s',
      p_full_name: 'Meera Shah',
      p_student: STUDENT,
      p_relation: 'mother',
      p_phone: null,
      p_email: 'meera@example.com',
    });
  });

  it('refuses a wrong relation or username', () => {
    const base = { student_id: STUDENT, username: 'meera', full_name: 'Meera', relation: 'mother' };
    expect(createParentLoginInput.safeParse({ ...base, relation: 'aunt' }).success).toBe(false);
    expect(createParentLoginInput.safeParse({ ...base, username: '-x' }).success).toBe(false);
  });
});

describe('parent PIN on this device', () => {
  beforeEach(() => mockVault.clear());

  it('checks a 4-digit PIN and counts wrong tries until it locks', async () => {
    expect(parentPin.isPin('12a4')).toBe(false);
    await expect(parentPin.setPin('p', '123')).rejects.toThrow();
    expect(await parentPin.checkPin('p', '1234')).toBe('none');
    await parentPin.setPin('p', '2468');
    const raw = mockVault.get('tuition.parentPin.p') ?? null;
    expect(raw).not.toContain('2468');
    const saved = JSON.parse(raw ?? '{}') as { salt: string; hash: string };
    expect(saved.hash).toBe(parentPin.hashPin('p', saved.salt, '2468'));
    expect(parentPin.hashPin('q', saved.salt, '2468')).not.toBe(saved.hash);
    expect(await parentPin.checkPin('p', '2468')).toBe('ok');
    for (let i = 0; i < parentPin.MAX_PIN_TRIES - 1; i += 1) {
      expect(await parentPin.checkPin('p', '0000')).toBe('wrong');
    }
    expect(await parentPin.checkPin('p', '0000')).toBe('locked');
    expect(await parentPin.hasPin('p')).toBe(false);
  });

  it('a right PIN resets the count', async () => {
    await parentPin.setPin('p', '2468');
    await parentPin.checkPin('p', '0000');
    await parentPin.checkPin('p', '2468');
    for (let i = 0; i < parentPin.MAX_PIN_TRIES - 1; i += 1) await parentPin.checkPin('p', '0000');
    expect(await parentPin.hasPin('p')).toBe(true);
  });
});
