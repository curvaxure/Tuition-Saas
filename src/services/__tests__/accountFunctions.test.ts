// The pure parts of the account Edge Functions (supabase/functions/_shared)
// and how the app reads their errors.
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

import {
  createAccountArgs,
  createAccountInput,
  domainOf,
  loginEmail,
  temporaryPassword,
} from '../../../supabase/functions/_shared/accounts';
import { legacySwitches, presetLevels } from '@/lib/staffLevels';
import { functionError } from '../functions';

jest.mock('../supabaseClient', () => ({ supabase: {} }));

const BRANCH = '20000000-0000-4000-8000-00000000000a';
const BATCH = '46000000-0000-4000-8000-00000000000a';

const student = {
  role: 'student',
  username: 'Riya.S',
  full_name: ' Riya Sharma ',
  branch_id: BRANCH,
  batch_id: BATCH,
  parent_name: 'Meera Sharma',
  parent_phone: '+91 98765 43210',
  parent_email: '',
  school_name: 'City School',
};

describe('create-account input', () => {
  it('accepts a student and drops empty optional fields', () => {
    const parsed = createAccountInput.parse(student);
    expect(parsed).toMatchObject({ full_name: 'Riya Sharma', school_name: 'City School' });
    expect(parsed).not.toHaveProperty('parent_email', '');
  });

  it('needs the parent name and phone for a student', () => {
    const { parent_phone: _omit, ...withoutPhone } = student;
    expect(createAccountInput.safeParse(withoutPhone).success).toBe(false);
  });

  it('refuses usernames outside the format and unknown roles', () => {
    expect(createAccountInput.safeParse({ ...student, username: 'a b' }).success).toBe(false);
    expect(createAccountInput.safeParse({ ...student, role: 'super_admin' }).success).toBe(false);
  });

  it('accepts a teacher with branches, pay and subjects', () => {
    const teacher = createAccountInput.parse({
      role: 'teacher',
      username: 'rahul.d',
      full_name: 'Rahul D',
      branch_ids: [BRANCH],
      pay_model: 'per_hour',
      rate_paise: 50000,
      subject_ids: [],
    });
    expect(createAccountArgs(teacher, 'u1')).toEqual({
      p_user_id: 'u1',
      p_role: 'teacher',
      p_username: 'rahul.d',
      p_full_name: 'Rahul D',
      p_branch_ids: [BRANCH],
      p_details: { pay_model: 'per_hour', rate_paise: 50000, subject_ids: [] },
    });
  });

  it('turns one branch into the branch list for students and admins', () => {
    const admin = createAccountInput.parse({
      role: 'admin',
      username: 'asha.k',
      full_name: 'Asha K',
      branch_id: BRANCH,
      permissions: legacySwitches(presetLevels('frontDesk')),
    });
    expect(createAccountArgs(admin, 'u2')).toMatchObject({
      p_branch_ids: [BRANCH],
      p_details: {
        permissions: ['fees', 'accounts', 'academics', 'enquiries', 'announcements'],
      },
    });
  });
});

describe('login addresses', () => {
  it('lower-cases the username at the caller’s domain', () => {
    expect(loginEmail(' Riya.S ', domainOf('demo.owner26@login.tuition.test'))).toBe(
      'riya.s@login.tuition.test',
    );
  });
});

describe('temporaryPassword', () => {
  it('has 12 characters with a small letter, a capital, a digit and a symbol, no look-alikes', () => {
    for (let i = 0; i < 200; i += 1) {
      const password = temporaryPassword();
      expect(password).toMatch(/^[a-km-zA-HJ-NP-Z2-9]{11}[@#$%&*]$/);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[A-Z]/);
      expect(password).toMatch(/[0-9]/);
    }
  });

  it('tries again when a draw misses a kind', () => {
    let call = 0;
    // First draw: only "a" (no capital, no digit); second: "a", "A" (23) and "2" (47) in turn.
    const random = (count: number) => {
      call += 1;
      return Uint32Array.from({ length: count }, (_, i) => (call === 1 ? 0 : [0, 23, 47][i % 3]!));
    };
    expect(temporaryPassword(random)).toBe('aA2aA2aA2aA*');
    expect(call).toBe(2);
  });
});

describe('functionError', () => {
  const httpError = (body: unknown) =>
    new FunctionsHttpError(new Response(JSON.stringify(body), { status: 409 }));

  it('reads the function’s error code', async () => {
    await expect(functionError(httpError({ error: 'username_taken' }))).resolves.toMatchObject({
      code: 'username_taken',
    });
    await expect(functionError(httpError({ error: 'not_allowed' }))).resolves.toMatchObject({
      code: 'not_allowed',
    });
  });

  it('reads a hint the function passes on (platform-team: address refused)', async () => {
    await expect(
      functionError(httpError({ error: 'validation', hint: 'email_undeliverable' })),
    ).resolves.toMatchObject({
      code: 'email_undeliverable',
      messageKey: 'errors.emailUndeliverable',
    });
  });

  it('treats unknown bodies as unknown and fetch failures as offline', async () => {
    await expect(functionError(httpError({ nope: 1 }))).resolves.toMatchObject({
      code: 'unknown',
    });
    await expect(functionError(new FunctionsFetchError('down'))).resolves.toMatchObject({
      code: 'network',
    });
  });
});
