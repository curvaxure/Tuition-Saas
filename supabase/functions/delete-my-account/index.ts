// delete-my-account (SaaS M5d): app stores ask that people can delete their
// own account in the app.
//   delete_my_account() runs as the caller: a student's request goes to the
//   office (the DPDP delete request); for staff it checks the rules (the
//   last Centre head closes the centre instead) and writes the audit row.
//   Then finish_account_deletion (service role) hides the account (30 days,
//   then anonymised) and the login is banned and signed out everywhere.
import { z } from 'npm:zod@4';

import { clientsFor } from '../_shared/clients.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';

const input = z.object({ reason: z.string().trim().max(500).optional() });

Deno.serve(
  handle(async (req) => {
    const parsed = input.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const { asCaller, admin, callerId } = await clientsFor(req);

    const { data: outcome, error } = await asCaller.rpc('delete_my_account', {
      p_reason: parsed.data.reason ?? null,
    });
    if (error) throw new FunctionError(fromDbError(error));
    if (outcome !== 'delete') return json({ outcome: 'requested' });

    const finish = await admin.rpc('finish_account_deletion', { p_user: callerId });
    if (finish.error) throw new FunctionError(fromDbError(finish.error));
    const ban = await admin.auth.admin.updateUserById(callerId, { ban_duration: '876000h' });
    if (ban.error) throw new FunctionError('unknown');
    const token = req.headers.get('Authorization')?.slice('Bearer '.length) ?? '';
    await admin.auth.admin.signOut(token, 'global').catch(() => undefined);
    return json({ outcome: 'deleted' });
  }),
);
