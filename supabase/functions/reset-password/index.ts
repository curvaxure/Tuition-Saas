// reset-password (Unit 10): an Admin (Accounts switch) or the SuperAdmin
// gives a person a new temporary password, shown once; the person must
// change it at next sign-in. Who may reset whom: can_manage_person().
import { resetPasswordInput, temporaryPassword } from '../_shared/accounts.ts';
import { clientsFor } from '../_shared/clients.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';

Deno.serve(
  handle(async (req) => {
    const parsed = resetPasswordInput.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const { user_id } = parsed.data;
    const { asCaller, admin } = await clientsFor(req);

    const allowed = await asCaller.rpc('can_manage_person', { p_user: user_id, p_action: 'reset' });
    if (allowed.error) throw new FunctionError(fromDbError(allowed.error));
    if (!allowed.data) throw new FunctionError('not_allowed');

    const password = temporaryPassword();
    const updated = await admin.auth.admin.updateUserById(user_id, { password });
    if (updated.error) {
      throw new FunctionError(updated.error.status === 404 ? 'not_found' : 'unknown');
    }

    // The new password cleared the flag (auth trigger); set it again.
    const flagged = await asCaller.rpc('require_password_change', { p_user: user_id });
    if (flagged.error) throw new FunctionError(fromDbError(flagged.error));

    return json({ temporary_password: password });
  }),
);
