// export-student-data (Unit 40): a copy of everything stored about a
// student, for a parent's data request (DPDP), as a JSON file.
//   The data comes from student_data_export() called as the user, so only
//   the SuperAdmin and Admins with the Accounts switch of the student's
//   branch get it. The file is written to R2 under exports/<user>/ and a
//   download link valid for 10 minutes is returned (an R2 lifecycle rule
//   should delete exports/ after a day).
import { z } from 'npm:zod@4';

import { clientsFor } from '../_shared/clients.ts';
import { attachmentHeader } from '../_shared/files.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';
import { bucketFromEnv } from '../_shared/r2.ts';
import { secret } from '../_shared/env.ts';

const LINK_SECONDS = 600;
const input = z.object({ student_id: z.uuid() });

function todayIst(): string {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

Deno.serve(
  handle(async (req) => {
    const parsed = input.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const { asCaller, callerId } = await clientsFor(req);

    const { data, error } = await asCaller.rpc('student_data_export', {
      p_student: parsed.data.student_id,
    });
    if (error) throw new FunctionError(fromDbError(error));
    const body = new TextEncoder().encode(JSON.stringify(data, null, 2));

    const bucket = bucketFromEnv(secret);
    const key = `exports/${callerId}/${crypto.randomUUID()}.json`;
    const mime = 'application/json';
    const put = await fetch(
      await bucket.sign('PUT', key, 60, { headers: { 'content-type': mime } }),
      { method: 'PUT', headers: { 'Content-Type': mime }, body: body as BodyInit },
    );
    if (!put.ok) throw new FunctionError('unknown');

    const record = data as { student?: { admission_no?: string } } | null;
    const name = `student-data-${record?.student?.admission_no ?? 'export'}-${todayIst()}.json`;
    const url = await bucket.sign('GET', key, LINK_SECONDS, {
      query: { 'response-content-disposition': attachmentHeader(name) },
    });
    return json({ url, name, expires_in: LINK_SECONDS });
  }),
);
