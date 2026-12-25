// platform-team (unit M2d): the platform owner adds someone to the
// company's own team (Support, Sales, Billing or another owner). Their
// login is their own email: Supabase Auth emails them an invite to set a
// password. Names, roles and access are changed later with
// platform_save_staff() from the console.
import { z } from 'npm:zod@4';

import { clientsFor } from '../_shared/clients.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';

const input = z.object({
  email: z.email().trim().toLowerCase().max(254),
  full_name: z.string().trim().min(1).max(120),
  role: z.enum(['owner', 'support', 'sales', 'billing']),
});

Deno.serve(
  handle(async (req) => {
    const parsed = input.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const body = parsed.data;
    const { asCaller, admin } = await clientsFor(req);

    const me = await asCaller.rpc('platform_me');
    if (me.error) throw new FunctionError(fromDbError(me.error));
    if ((me.data as { role?: string } | null)?.role !== 'owner')
      throw new FunctionError('not_allowed');

    const invited = await admin.auth.admin.inviteUserByEmail(body.email, {
      data: { full_name: body.full_name },
    });
    if (invited.error || !invited.data.user) {
      // An existing login (a centre's or ours) is not reused.
      throw new FunctionError(invited.error?.status === 422 ? 'conflict' : 'unknown');
    }
    const userId = invited.data.user.id;
    const added = await admin.rpc('platform_add_staff', {
      p_user: userId,
      p_name: body.full_name,
      p_role: body.role,
    });
    if (added.error) {
      await admin.auth.admin.deleteUser(userId);
      throw new FunctionError(fromDbError(added.error));
    }
    return json({ user_id: userId });
  }),
);
