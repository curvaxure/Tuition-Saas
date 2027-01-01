// create-account (Unit 10): an Admin with the Accounts switch or the
// SuperAdmin creates a login. The login is made with the service role;
// everything else is written by create_account_rows() as the caller, which
// checks the permission. If that fails, the login is removed again.
// Returns the temporary password once (owner, 2026-12-10).
import {
  createAccountArgs,
  createAccountInput,
  type CreateAccountInput,
  centreLoginDomain,
  loginEmail,
  temporaryPassword,
} from '../_shared/accounts.ts';
import { clientsFor } from '../_shared/clients.ts';
import { loginDetailsEmail, mailerFromEnv } from '../_shared/email.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';
import { secret } from '../_shared/env.ts';

/**
 * Emails the login details to the parent (students) or the person (staff)
 * when there is an address (Unit 12). Best effort: the account exists
 * either way and the Admin sees the password once. Returns the address
 * used, or null.
 */
async function emailLoginDetails(input: CreateAccountInput, password: string) {
  const to = input.role === 'student' ? input.parent_email : input.contact_email;
  if (!to) return null;
  try {
    const mailer = mailerFromEnv(secret);
    const sent = await mailer.send(
      loginDetailsEmail(mailer.appName, to, {
        fullName: input.full_name,
        username: input.username,
        password,
        isStudent: input.role === 'student',
      }),
    );
    // Only "Resend 403" or "Resend unreachable": the body may hold the address.
    if (!sent.ok) console.error('create-account: login email not sent', sent.error.split(':')[0]);
    return sent.ok ? to : null;
  } catch {
    console.error('create-account: email not set up');
    return null;
  }
}

Deno.serve(
  handle(async (req) => {
    const parsed = createAccountInput.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const input = parsed.data;
    const { asCaller, admin } = await clientsFor(req);

    // Also the first permission check: only Admins with the Accounts
    // switch and the SuperAdmin may call it.
    const available = await asCaller.rpc('username_available', { p_username: input.username });
    if (available.error) throw new FunctionError(fromDbError(available.error));
    if (!available.data) throw new FunctionError('username_taken');

    // The login lives at the caller's centre: {username}@{code}.login.{app domain}.
    const centre = await asCaller.rpc('my_centre_code');
    if (centre.error || typeof centre.data !== 'string') throw new FunctionError('not_allowed');
    const appDomain = secret('APP_DOMAIN');
    if (!appDomain) throw new Error('APP_DOMAIN is not set');

    const password = temporaryPassword();
    const created = await admin.auth.admin.createUser({
      email: loginEmail(input.username, centreLoginDomain(centre.data, appDomain)),
      password,
      email_confirm: true,
    });
    if (created.error || !created.data.user) {
      throw new FunctionError(
        created.error?.code === 'email_exists' ? 'username_taken' : 'unknown',
      );
    }
    const userId = created.data.user.id;

    const rows = await asCaller.rpc('create_account_rows', createAccountArgs(input, userId));
    if (rows.error) {
      await admin.auth.admin.deleteUser(userId);
      const code = fromDbError(rows.error);
      throw new FunctionError(code === 'conflict' ? 'username_taken' : code);
    }
    const result = rows.data as { admission_no: string | null };
    const emailedTo = await emailLoginDetails(input, password);
    return json({
      user_id: userId,
      username: input.username,
      admission_no: result.admission_no,
      temporary_password: password,
      emailed_to: emailedTo,
    });
  }),
);
