// Parent and child logins on a shared phone (M3) against the fake Supabase
// auth client of the sibling switch test, plus my_children() for links.
import * as authService from '../authService';
import * as parentPin from '../parentPin';

type Role = 'student' | 'admin' | 'parent';
interface FakeSession {
  access_token: string;
  refresh_token: string;
  user: { id: string };
}

const people: Record<string, { id: string; role: Role; fullName: string; password: string }> = {
  aarav: { id: 'u-aarav', role: 'student', fullName: 'Aarav Shah', password: 'pw-aarav1' },
  diya: { id: 'u-diya', role: 'student', fullName: 'Diya Shah', password: 'pw-diya1' },
  isha: { id: 'u-isha', role: 'student', fullName: 'Isha Shah', password: 'pw-isha1' },
  kabir: { id: 'u-kabir', role: 'student', fullName: 'Kabir Shah', password: 'pw-kabir1' },
  priya: { id: 'u-priya', role: 'admin', fullName: 'Priya Kulkarni', password: 'pw-priya1' },
  meera: { id: 'u-meera', role: 'parent', fullName: 'Meera Shah', password: 'pw-meera1' },
  ravi: { id: 'u-ravi', role: 'parent', fullName: 'Ravi Rao', password: 'pw-ravi1' },
};
const byId = (id: string) => Object.entries(people).find(([, p]) => p.id === id);

const mockAuth = (() => {
  let stored: FakeSession | null = null;
  let counter = 0;
  const revoked = new Set<string>();
  const listeners = new Set<(event: string, session: FakeSession | null) => void>();
  const emit = (event: string) => listeners.forEach((l) => l(event, stored));
  const issue = (userId: string): FakeSession => {
    counter += 1;
    return { access_token: `at-${counter}`, refresh_token: `rt-${counter}`, user: { id: userId } };
  };
  return {
    reset() {
      stored = null;
      revoked.clear();
      listeners.clear();
    },
    revoke: (token: string) => revoked.add(token),
    current: () => stored,
    getSession: () => Promise.resolve({ data: { session: stored }, error: null }),
    signInWithPassword({ email, password }: { email: string; password: string }) {
      const entry = Object.entries(people).find(([key]) => email.startsWith(`${key}@`));
      if (!entry || entry[1].password !== password) {
        return Promise.resolve({
          data: { user: null, session: null },
          error: { name: 'AuthApiError', code: 'invalid_credentials', message: 'Invalid' },
        });
      }
      stored = issue(entry[1].id);
      sessions.set(stored.refresh_token, entry[1].id);
      emit('SIGNED_IN');
      return Promise.resolve({ data: { user: stored.user, session: stored }, error: null });
    },
    setSession({ refresh_token }: { access_token: string; refresh_token: string }) {
      const userId = refresh_token.startsWith('rt-') ? sessions.get(refresh_token) : undefined;
      if (revoked.has(refresh_token) || !userId) {
        // auth-js drops the stored session when a refresh is refused.
        stored = null;
        emit('SIGNED_OUT');
        return Promise.resolve({
          data: { user: null, session: null },
          error: { name: 'AuthApiError', code: 'refresh_token_not_found', message: 'Invalid' },
        });
      }
      stored = { ...issue(userId), refresh_token };
      emit('SIGNED_IN');
      return Promise.resolve({ data: { user: stored.user, session: stored }, error: null });
    },
    signOut() {
      if (stored) revoked.add(stored.refresh_token);
      stored = null;
      emit('SIGNED_OUT');
      return Promise.resolve({ error: null });
    },
    onAuthStateChange(listener: (event: string, session: FakeSession | null) => void) {
      listeners.add(listener);
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
    },
  };
})();

// refresh token → user, filled as sessions are issued.
const sessions = new Map<string, string>();

const mockVault = new Map<string, string>();

// Factories are hoisted above the fakes, so they are read lazily.
// Meera is the parent of Aarav and Diya; Ravi of Kabir.
const links: Record<string, string[]> = { 'u-meera': ['u-aarav', 'u-diya'], 'u-ravi': ['u-kabir'] };

jest.mock('../supabaseClient', () => ({
  supabase: {
    get auth() {
      return mockAuth;
    },
    rpc: (name: string) => {
      if (name !== 'my_children') return Promise.reject(new Error(name));
      const me = mockAuth.current()?.user.id ?? '';
      return Promise.resolve({
        data: (links[me] ?? []).map((id) => ({ student_id: id })),
        error: null,
      });
    },
  },
}));
jest.mock('../sessionStorage', () => ({
  vaultStorage: {
    getItem: (key: string) => Promise.resolve(mockVault.get(key) ?? null),
    setItem: (key: string, value: string) => Promise.resolve(void mockVault.set(key, value)),
    removeItem: (key: string) => Promise.resolve(void mockVault.delete(key)),
  },
}));
jest.mock('@/lib/clientConfig', () => ({ getClientConfig: () => ({ appDomain: 'demo.test' }) }));
jest.mock('@/lib/username', () => ({
  isEmailLogin: (input: string) => input.includes('@'),
  loginEmail: (username: string, centre: string, domain: string) =>
    `${username}@${centre}.login.${domain}`,
}));
jest.mock('@/stores/centre', () => ({
  useCentre: { getState: () => ({ centre: { code: 'demo', name: 'Demo' } }) },
}));
jest.mock('../api', () => ({
  getMyProfile: (userId: string) => {
    const entry = byId(userId);
    if (!entry) return Promise.reject(new Error('missing'));
    const [username, p] = entry;
    return Promise.resolve({
      id: p.id,
      role: p.role,
      username,
      fullName: p.fullName,
      gate: 'ok',
      permissions: [],
    });
  },
}));

beforeEach(() => {
  mockAuth.reset();
  mockVault.clear();
  sessions.clear();
});

const others = async () =>
  (await authService.listOtherAccounts()).map((a) => `${a.username}:${a.role}`);

describe('parent and child on a shared phone', () => {
  it('a parent adds their own child, who becomes the one shown', async () => {
    const meera = await authService.signIn('meera', people.meera!.password);
    const aarav = await authService.addAccount(meera, 'aarav', people.aarav!.password);
    expect(aarav.profile.role).toBe('student');
    expect(await others()).toEqual(['meera:parent']);
  });

  it("refuses another family's child and puts the parent back", async () => {
    const meera = await authService.signIn('meera', people.meera!.password);
    await expect(
      authService.addAccount(meera, 'kabir', people.kabir!.password),
    ).rejects.toMatchObject({ code: 'not_your_child' });
    expect(mockAuth.current()?.user.id).toBe('u-meera');
    expect(await others()).toEqual([]);
  });

  it('a child adds their own parent; another parent is refused', async () => {
    const kabir = await authService.signIn('kabir', people.kabir!.password);
    await expect(
      authService.addAccount(kabir, 'meera', people.meera!.password, 'parent'),
    ).rejects.toMatchObject({ code: 'not_your_child' });
    expect(mockAuth.current()?.user.id).toBe('u-kabir');
    const ravi = await authService.addAccount(kabir, 'ravi', people.ravi!.password, 'parent');
    expect(ravi.profile.role).toBe('parent');
    expect(await others()).toEqual(['kabir:student']);
  });

  it('only one parent per phone', async () => {
    const aarav = await authService.signIn('aarav', people.aarav!.password);
    const meera = await authService.addAccount(aarav, 'meera', people.meera!.password, 'parent');
    const back = await authService.switchAccount(meera, 'u-aarav');
    await expect(
      authService.addAccount(back, 'meera', people.meera!.password, 'parent'),
    ).rejects.toMatchObject({ code: 'too_many_accounts' });
  });

  it('the switch from child to parent needs the PIN; parent to child does not', async () => {
    const meera = await authService.signIn('meera', people.meera!.password);
    await parentPin.setPin('u-meera', '4826');
    const aarav = await authService.addAccount(meera, 'aarav', people.aarav!.password);

    await expect(authService.switchAccount(aarav, 'u-meera', '1111')).rejects.toMatchObject({
      code: 'wrong_pin',
    });
    expect(mockAuth.current()?.user.id).toBe('u-aarav');

    const back = await authService.switchAccount(aarav, 'u-meera', '4826');
    expect(back.userId).toBe('u-meera');
    const child = await authService.switchAccount(back, 'u-aarav');
    expect(child.userId).toBe('u-aarav');
  });

  it('five wrong PINs sign the parent out of this phone', async () => {
    const meera = await authService.signIn('meera', people.meera!.password);
    await parentPin.setPin('u-meera', '4826');
    const aarav = await authService.addAccount(meera, 'aarav', people.aarav!.password);
    for (let i = 0; i < 4; i += 1) {
      await expect(authService.switchAccount(aarav, 'u-meera', '0000')).rejects.toMatchObject({
        code: 'wrong_pin',
      });
    }
    await expect(authService.switchAccount(aarav, 'u-meera', '0000')).rejects.toMatchObject({
      code: 'pin_locked',
    });
    expect(await others()).toEqual([]);
    expect(await parentPin.hasPin('u-meera')).toBe(false);
  });

  it('a parent with no PIN on this phone cannot be opened from a child', async () => {
    const aarav = await authService.signIn('aarav', people.aarav!.password);
    const meera = await authService.addAccount(aarav, 'meera', people.meera!.password, 'parent');
    const child = await authService.switchAccount(meera, 'u-aarav');
    await expect(authService.switchAccount(child, 'u-meera')).rejects.toMatchObject({
      code: 'pin_required',
    });
    expect(await others()).toEqual([]);
  });

  it('signing the parent out takes their PIN off this phone', async () => {
    await authService.signIn('meera', people.meera!.password);
    await parentPin.setPin('u-meera', '4826');
    await authService.signOut();
    expect(await parentPin.hasPin('u-meera')).toBe(false);
  });
});
