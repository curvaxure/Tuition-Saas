// export-centre-data (SaaS M5d): every row the centre holds, as one JSON
// file, for the Centre head before closing the centre (or any time).
//   The data comes from centre_data_export() called as the user, so only a
//   Centre head of that centre gets it. The file is written to R2 under
//   exports/<user>/ and a download link valid for 10 minutes is returned.
import { clientsFor } from '../_shared/clients.ts';
import { attachmentHeader } from '../_shared/files.ts';
import { FunctionError, fromDbError, handle, json } from '../_shared/http.ts';
import { bucketFromEnv } from '../_shared/r2.ts';
import { secret } from '../_shared/env.ts';

const LINK_SECONDS = 600;

function todayIst(): string {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

Deno.serve(
  handle(async (req) => {
    const { asCaller, callerId } = await clientsFor(req);

    const { data, error } = await asCaller.rpc('centre_data_export');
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

    const record = data as { centre?: { code?: string } } | null;
    const name = `centre-data-${record?.centre?.code ?? 'export'}-${todayIst()}.json`;
    const url = await bucket.sign('GET', key, LINK_SECONDS, {
      query: { 'response-content-disposition': attachmentHeader(name) },
    });
    return json({ url, name, expires_in: LINK_SECONDS });
  }),
);
