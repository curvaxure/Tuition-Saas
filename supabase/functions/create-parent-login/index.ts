// create-parent-login (M3): an Admin with the Accounts switch (on the
// student's branch) or the Centre head makes a parent's login and links it
// to the student. The login is made with the service role; the profile and
// the link are written by create_parent_rows() as the caller, which checks
// the permission. If that fails, the login is removed again. Returns the
// temporary password once, and emails it when an address was given.
import { centreLoginDomain, loginEmail, temporaryPassword } from '../_shared/accounts.ts';
import { clientsFor } from '../_shared/clients.ts';
import { loginDetailsEmail, mailerFromEnv } from '../_shared/email.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';
import {
  createParentArgs,
  createParentLoginInput,
  type CreateParentLoginInput,
} from '../_shared/parents.ts';
import { secret } from '../_shared/env.ts';

async function emailLoginDetails(input: CreateParentLoginInput, password: string) {
  if (!input.contact_email) return null;
  try {
    const mailer = mailerFromEnv(secret);
    const sent = await mailer.send(
      loginDetailsEmail(mailer.appName, input.contact_email, {
        fullName: input.full_name,
        username: input.username,
        password,
        isStudent: false,
      }),
    );
    // Only "Resend 403" or "Resend unreachable": the body may hold the address.
    if (!sent.ok)
      console.error('create-parent-login: login email not sent', sent.error.split(':')[0]);
    return sent.ok ? input.contact_email : null;
  } catch {
    console.error('create-parent-login: email not set up');
    return null;
  }
}

Deno.serve(
  handle(async (req) => {
    const parsed = createParentLoginInput.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const input = parsed.data;
    const { asCaller, admin } = await clientsFor(req);

    // Also the first permission check: Accounts switch or Centre head.
    const available = await asCaller.rpc('username_available', { p_username: input.username });
    if (available.error) throw new FunctionError(fromDbError(available.error));
    if (!available.data) throw new FunctionError('username_taken');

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

    const rows = await asCaller.rpc('create_parent_rows', createParentArgs(input, userId));
    if (rows.error) {
      await admin.auth.admin.deleteUser(userId);
      const code = fromDbError(rows.error);
      throw new FunctionError(code === 'conflict' ? 'username_taken' : code);
    }
    const emailedTo = await emailLoginDetails(input, password);
    return json({
      user_id: userId,
      username: input.username,
      temporary_password: password,
      emailed_to: emailedTo,
    });
  }),
);
