// change-username (Unit 10): an Admin (Accounts switch) or the SuperAdmin
// changes a person's username. The login address changes with the service
// role, then rename_person() stores the username as the caller; if that
// fails the old address is put back. Password and sessions are unchanged.
import { changeUsernameInput, domainOf, isUsernameLogin, loginEmail } from '../_shared/accounts.ts';
import { clientsFor } from '../_shared/clients.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';

Deno.serve(
  handle(async (req) => {
    const parsed = changeUsernameInput.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const { user_id, username } = parsed.data;
    const { asCaller, admin } = await clientsFor(req);

    const allowed = await asCaller.rpc('can_manage_person', { p_user: user_id, p_action: 'edit' });
    if (allowed.error) throw new FunctionError(fromDbError(allowed.error));
    if (!allowed.data) throw new FunctionError('not_allowed');

    const current = await admin.auth.admin.getUserById(user_id);
    const oldEmail = current.data.user?.email;
    if (current.error || !oldEmail) throw new FunctionError('not_found');
    // A Centre head who signed up logs in with their own email, which a
    // username change leaves alone.
    const newEmail = isUsernameLogin(oldEmail)
      ? loginEmail(username, domainOf(oldEmail))
      : oldEmail;

    // Only the letter case changes (or an email login): same login address.
    const moved = newEmail !== oldEmail;
    if (moved) {
      const available = await asCaller.rpc('username_available', { p_username: username });
      if (available.error) throw new FunctionError(fromDbError(available.error));
      if (!available.data) throw new FunctionError('username_taken');
      const updated = await admin.auth.admin.updateUserById(user_id, {
        email: newEmail,
        email_confirm: true,
      });
      if (updated.error) {
        throw new FunctionError(
          updated.error.code === 'email_exists' ? 'username_taken' : 'unknown',
        );
      }
    }

    const renamed = await asCaller.rpc('rename_person', { p_user: user_id, p_username: username });
    if (renamed.error) {
      if (moved)
        await admin.auth.admin.updateUserById(user_id, { email: oldEmail, email_confirm: true });
      const code = fromDbError(renamed.error);
      throw new FunctionError(code === 'conflict' ? 'username_taken' : code);
    }
    return json({ username });
  }),
);
