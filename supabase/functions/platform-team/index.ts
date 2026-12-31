// platform-team (unit M2d): the platform owner adds someone to the
// company's own team (Support, Sales, Billing or another owner). Their
// login is their own email: Supabase Auth emails them an invite to set a
// password. Names, roles and access are changed later with
// platform_save_staff() from the console.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@4';

import { clientsFor } from '../_shared/clients.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';

const input = z.object({
  email: z.email().trim().toLowerCase().max(254),
  full_name: z.string().trim().min(1).max(120),
  role: z.enum(['owner', 'support', 'sales', 'billing']),
});

// Auth refusing the address itself: the mail service will not send to it
// (Auth refuses example.com, for one) or it is not an address mail can reach.
const UNDELIVERABLE = new Set(['email_address_invalid', 'email_address_not_authorized']);

/**
 * Removes a login a failed invite may have left behind: only one with this
 * email that was made during this call (an older one is someone's own).
 */
async function removeHalfMade(admin: SupabaseClient, email: string, since: number): Promise<void> {
  const perPage = 1000;
  for (let page = 1; page <= 50; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) return;
    const found = data.users.find((user) => user.email?.toLowerCase() === email);
    if (found) {
      // Allow a few seconds of clock difference between us and Auth.
      if (Date.parse(found.created_at) >= since - 5000 && !found.last_sign_in_at) {
        await admin.auth.admin.deleteUser(found.id);
      }
      return;
    }
    if (data.users.length < perPage) return;
  }
}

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

    const startedAt = Date.now();
    const invited = await admin.auth.admin.inviteUserByEmail(body.email, {
      data: { full_name: body.full_name },
    });
    if (invited.error || !invited.data.user) {
      // An existing login (a centre's or ours) is not reused.
      if (invited.error?.status === 422) throw new FunctionError('conflict');
      // The invite failed after Auth may have made the login: remove it.
      await removeHalfMade(admin, body.email, startedAt).catch(() => undefined);
      const code = (invited.error as { code?: string } | null)?.code ?? '';
      console.error('platform-team invite failed', invited.error?.status ?? null, code);
      if (UNDELIVERABLE.has(code)) {
        // The app shows "That email address can't receive mail" on the field.
        return json({ error: 'validation', hint: 'email_undeliverable' }, 400);
      }
      throw new FunctionError('unknown');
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
