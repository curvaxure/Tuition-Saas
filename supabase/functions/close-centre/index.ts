// close-centre (SaaS M5d): the Centre head closes their centre.
//   close_centre() runs as the caller (checks the role and the typed centre
//   code, marks the centre closed, switches off every other login and keeps
//   the list for a reopening). The caller's own login is switched off last
//   with the service role (finish_centre_close), and their sessions end.
//   The platform deletes the data 30 days after closed_at.
import { z } from 'npm:zod@4';

import { clientsFor } from '../_shared/clients.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';

const input = z.object({
  code: z.string().trim().min(3).max(30),
  reason: z.string().trim().max(500).optional(),
});

Deno.serve(
  handle(async (req) => {
    const parsed = input.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const { asCaller, admin, callerId } = await clientsFor(req);

    const { data: centreId, error } = await asCaller.rpc('close_centre', {
      p_code: parsed.data.code,
      p_reason: parsed.data.reason ?? null,
    });
    if (error) throw new FunctionError(fromDbError(error));

    const finish = await admin.rpc('finish_centre_close', { p_centre: centreId });
    if (finish.error) throw new FunctionError(fromDbError(finish.error));
    const token = req.headers.get('Authorization')?.slice('Bearer '.length) ?? '';
    await admin.auth.admin.signOut(token, 'global').catch(() => undefined);
    return json({ closed: true });
  }),
);
