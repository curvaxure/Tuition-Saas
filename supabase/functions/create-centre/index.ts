// create-centre (SaaS unit S03): step 3 of sign up. The caller has just
// proved their email with a one-time code (a Supabase Auth login with no
// profile yet). This makes their centre on the 14-day trial and makes them
// its Centre head; their login stays their own email. Next they set a
// password (the must-change-password gate) and run the onboarding wizard.
import { z } from 'npm:zod@4';

import { clientsFor } from '../_shared/clients.ts';
import { cleanString } from '../_shared/text.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';

const input = z.object({
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{2,29}$/),
  name: cleanString().min(1).max(120),
  kind: z.enum(['solo', 'institute']),
  owner_name: cleanString().min(1).max(120),
  city: cleanString().max(80).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ]{6,20}$/)
    .optional(),
  students: z.enum(['up_to_50', 'up_to_300', 'up_to_1000', 'more']).optional(),
});

Deno.serve(
  handle(async (req) => {
    const parsed = input.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const body = parsed.data;
    const { asCaller, admin, callerId } = await clientsFor(req);

    const free = await asCaller.rpc('centre_code_available', { p_code: body.code });
    if (free.error) throw new FunctionError(fromDbError(free.error));
    if (!free.data) throw new FunctionError('conflict');

    const made = await admin.rpc('create_centre', {
      p_user_id: callerId,
      p_code: body.code,
      p_name: body.name,
      p_kind: body.kind,
      p_owner_name: body.owner_name,
      p_city: body.city ?? null,
      p_phone: body.phone ?? null,
      p_students: body.students ?? null,
    });
    if (made.error) throw new FunctionError(fromDbError(made.error));
    return json({ centre_id: made.data, code: body.code });
  }),
);
