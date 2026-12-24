// Sibling account switch (Unit 06b) against a fake Supabase auth client:
// sessions, token revocation and auth events behave like auth-js 2.x.
import * as authService from '../authService';

type Role = 'student' | 'admin';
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
jest.mock('../supabaseClient', () => ({
  supabase: {
    get auth() {
      return mockAuth;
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

const signOutEvents: (string | null)[] = [];

beforeEach(() => {
  mockAuth.reset();
  mockVault.clear();
  sessions.clear();
  signOutEvents.length = 0;
  authService.onAuthChange((userId) => signOutEvents.push(userId));
});

async function signInAarav() {
  return authService.signIn('aarav', people.aarav!.password);
}

const others = async () => (await authService.listOtherAccounts()).map((a) => a.username);

describe('sibling account switch', () => {
  it('adds a second child and keeps the first one saved', async () => {
    const aarav = await signInAarav();
    signOutEvents.length = 0;

    const diya = await authService.addAccount(aarav, 'diya', people.diya!.password);

    expect(diya.profile.fullName).toBe('Diya Shah');
    expect(mockAuth.current()?.user.id).toBe('u-diya');
    expect(await others()).toEqual(['aarav']);
    expect(signOutEvents).toEqual([]);
  });

  it('switches back and forth without reporting a sign-out', async () => {
    const aarav = await signInAarav();
    const diya = await authService.addAccount(aarav, 'diya', people.diya!.password);
    signOutEvents.length = 0;

    const back = await authService.switchAccount(diya, 'u-aarav');
    expect(back.userId).toBe('u-aarav');
    expect(mockAuth.current()?.user.id).toBe('u-aarav');
    expect(await others()).toEqual(['diya']);

    const again = await authService.switchAccount(back, 'u-diya');
    expect(again.userId).toBe('u-diya');
    expect(await others()).toEqual(['aarav']);
    expect(signOutEvents).toEqual([]);
  });

  it('keeps the current child when the password is wrong', async () => {
    const aarav = await signInAarav();

    await expect(authService.addAccount(aarav, 'diya', 'wrong-pw1')).rejects.toMatchObject({
      code: 'invalid_credentials',
    });
    expect(mockAuth.current()?.user.id).toBe('u-aarav');
    expect(await others()).toEqual([]);
  });

  it('refuses a staff account and puts the child back', async () => {
    const aarav = await signInAarav();

    await expect(
      authService.addAccount(aarav, 'priya', people.priya!.password),
    ).rejects.toMatchObject({ code: 'students_only' });
    expect(mockAuth.current()?.user.id).toBe('u-aarav');
    expect(await others()).toEqual([]);
  });

  it('allows at most four children on a device', async () => {
    let user = await signInAarav();
    user = await authService.addAccount(user, 'diya', people.diya!.password);
    user = await authService.addAccount(user, 'isha', people.isha!.password);
    user = await authService.addAccount(user, 'kabir', people.kabir!.password);
    expect(await others()).toHaveLength(3);

    await expect(authService.addAccount(user, 'diya', people.diya!.password)).rejects.toMatchObject(
      { code: 'too_many_accounts' },
    );
  });

  it('signing out one child shows the next', async () => {
    const aarav = await signInAarav();
    await authService.addAccount(aarav, 'diya', people.diya!.password);

    const next = await authService.signOut();
    expect(next?.userId).toBe('u-aarav');
    expect(await others()).toEqual([]);

    expect(await authService.signOut()).toBeNull();
    expect(mockAuth.current()).toBeNull();
  });

  it('drops a saved child whose sign-in has expired and keeps the current one', async () => {
    const aarav = await signInAarav();
    const diya = await authService.addAccount(aarav, 'diya', people.diya!.password);
    const saved = JSON.parse(mockVault.get('tuition.savedAccounts')!) as { refreshToken: string }[];
    mockAuth.revoke(saved[0]!.refreshToken);

    await expect(authService.switchAccount(diya, 'u-aarav')).rejects.toMatchObject({
      code: 'session_expired',
    });
    expect(mockAuth.current()?.user.id).toBe('u-diya');
    expect(await others()).toEqual([]);
  });

  it('restores a saved child when none is active', async () => {
    const aarav = await signInAarav();
    await authService.addAccount(aarav, 'diya', people.diya!.password);
    // The app closed in the middle of a swap: Aarav is saved, nobody is active.
    mockAuth.reset();

    const restored = await authService.getSignedInUser();
    expect(restored?.userId).toBe('u-aarav');
    expect(await others()).toEqual([]);
  });
});
