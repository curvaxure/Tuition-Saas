// invoice-pdf (unit M2b): the GST invoice of a plan payment as a PDF.
// invoice_for_pdf() as the caller lets only the centre's Centre head read
// it. The PDF is made each time (the numbers never change), kept on R2
// and answered as a short-lived download link.
import { clientsFor } from '../_shared/clients.ts';
import { attachmentHeader, LINK_SECONDS } from '../_shared/files.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';
import { buildInvoicePdf, invoiceData, invoiceKey, invoicePdfInput } from '../_shared/invoice.ts';
import { bucketFromEnv } from '../_shared/r2.ts';
import { secret } from '../_shared/env.ts';

Deno.serve(
  handle(async (req) => {
    const parsed = invoicePdfInput.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const { asCaller } = await clientsFor(req);

    const res = await asCaller.rpc('invoice_for_pdf', { p_invoice: parsed.data.invoice_id });
    if (res.error) throw new FunctionError(fromDbError(res.error));
    if (!res.data) throw new FunctionError('not_found');
    const data = invoiceData.safeParse(res.data);
    if (!data.success) throw new Error('invoice_for_pdf answered an unexpected shape');

    const bytes = await buildInvoicePdf(data.data);
    const bucket = bucketFromEnv(secret);
    const key = invoiceKey(data.data);
    const put = await fetch(
      await bucket.sign('PUT', key, 60, { headers: { 'content-type': 'application/pdf' } }),
      { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: bytes as BodyInit },
    );
    if (!put.ok) throw new Error(`R2 PUT ${put.status}`);
    const url = await bucket.sign('GET', key, LINK_SECONDS, {
      query: { 'response-content-disposition': attachmentHeader(`${data.data.number}.pdf`) },
    });
    return json({ url, expires_in: LINK_SECONDS });
  }),
);
