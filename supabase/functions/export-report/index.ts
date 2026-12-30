// export-report (Unit 36): a report as an Excel or PDF file.
//   The rows come from the SQL report_* function called as the user, so
//   the same rights apply as on the Reports screen (Reports switch, plus
//   Fees for the money reports; all branches only for the SuperAdmin).
//   The file is written to R2 under exports/<user>/ and a download link
//   valid for 10 minutes is returned. Exports are not kept as file rows;
//   an R2 lifecycle rule should delete exports/ after a day.
// npm copy of SheetJS: its known advisories are about reading files; this
// function only writes them.
import * as XLSX from 'npm:xlsx@0.18.5';

import { clientsFor } from '../_shared/clients.ts';
import { attachmentHeader } from '../_shared/files.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';
import { bucketFromEnv } from '../_shared/r2.ts';
import {
  REPORT_COLUMNS,
  REPORT_TITLES,
  buildReportPdf,
  excelRows,
  exportReportInput,
  reportCall,
  reportFileName,
  totalsRow,
} from '../_shared/reportExport.ts';
import { secret } from '../_shared/env.ts';

const LINK_SECONDS = 600;
// Enough for a year of payments in a large branch; more is refused.
const MAX_ROWS = 20000;
const PAGE = 1000;

const MIME = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
} as const;

function todayIst(): string {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

Deno.serve(
  handle(async (req) => {
    const parsed = exportReportInput.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const input = parsed.data;
    const { asCaller, callerId } = await clientsFor(req);

    const { fn, args } = reportCall(input);
    // PostgREST returns at most 1000 rows a call: read in pages.
    const rows: Record<string, unknown>[] = [];
    for (;;) {
      const page = await asCaller.rpc(fn, args).range(rows.length, rows.length + PAGE - 1);
      if (page.error) throw new FunctionError(fromDbError(page.error));
      const got = (page.data ?? []) as Record<string, unknown>[];
      rows.push(...got);
      if (rows.length > MAX_ROWS) throw new FunctionError('validation');
      if (got.length < PAGE) break;
    }

    const today = todayIst();
    let bytes: Uint8Array;
    if (input.format === 'xlsx') {
      const table = excelRows(input.report, rows);
      const totals = totalsRow(input.report, rows);
      if (totals) table.push(excelRows(input.report, [totals])[1]!);
      const sheet = XLSX.utils.aoa_to_sheet(table);
      sheet['!cols'] = REPORT_COLUMNS[input.report].map((c) => ({ wch: Math.round(12 * c.width) }));
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, REPORT_TITLES[input.report].slice(0, 31));
      bytes = new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
    } else {
      bytes = await buildReportPdf({
        report: input.report,
        orgName: input.org_name,
        subtitle: input.subtitle,
        madeOn: today,
        rows,
      });
    }

    const bucket = bucketFromEnv(secret);
    const key = `exports/${callerId}/${crypto.randomUUID()}.${input.format}`;
    const mime = MIME[input.format];
    const put = await fetch(
      await bucket.sign('PUT', key, 60, { headers: { 'content-type': mime } }),
      { method: 'PUT', headers: { 'Content-Type': mime }, body: bytes as BodyInit },
    );
    if (!put.ok) throw new FunctionError('unknown');

    const name = reportFileName(input.report, today, input.format);
    const url = await bucket.sign('GET', key, LINK_SECONDS, {
      query: { 'response-content-disposition': attachmentHeader(name) },
    });
    return json({ url, name, rows: rows.length, expires_in: LINK_SECONDS });
  }),
);
