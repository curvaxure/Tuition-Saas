// import-students (SaaS unit M1d): students from an Excel or CSV sheet.
//   template: the empty sheet, as a download link (R2, 10 minutes).
//   check:    reads the uploaded sheet and returns each row with its
//             problems; nothing is saved.
//   import:   up to 25 checked rows: each becomes a student exactly as Admit
//             does (create_account_rows as the caller, so the Accounts switch
//             is checked), with the fees due as the opening balance of the
//             year's fee plan when the batch has a fee. A failed row does not
//             stop the others.
// The login is made with the service role; if the rows fail it is removed.
// npm copy of SheetJS: only used to write the template (its advisories are
// about reading files; reading uses our own _shared/xlsx.ts).
import * as XLSX from 'npm:xlsx@0.18.5';

import { centreLoginDomain, loginEmail, temporaryPassword } from '../_shared/accounts.ts';
import { clientsFor } from '../_shared/clients.ts';
import { attachmentHeader } from '../_shared/files.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';
import { bucketFromEnv } from '../_shared/r2.ts';
import {
  MAX_ROWS,
  TEMPLATE_HEADINGS,
  checkRows,
  importStudentsInput,
  mapHeadings,
  parentNameFor,
  usernameCandidates,
  type BatchRef,
  type ImportResult,
} from '../_shared/studentImport.ts';
import { SheetError, readSheet, type Inflate } from '../_shared/xlsx.ts';
import { secret } from '../_shared/env.ts';

const LINK_SECONDS = 600;
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const inflate: Inflate = async (bytes) =>
  new Uint8Array(
    await new Response(
      new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')),
    ).arrayBuffer(),
  );

function fromBase64(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

Deno.serve(
  handle(async (req) => {
    const parsed = importStudentsInput.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const input = parsed.data;
    const { asCaller, admin, callerId } = await clientsFor(req);

    // Staff only (the same check as the usernames lookup).
    const role = await asCaller.rpc('my_role');
    if (role.error || (role.data !== 'super_admin' && role.data !== 'admin')) {
      throw new FunctionError('not_allowed');
    }

    if (input.action === 'template') {
      const sheet = XLSX.utils.aoa_to_sheet([[...TEMPLATE_HEADINGS]]);
      sheet['!cols'] = TEMPLATE_HEADINGS.map((h) => ({ wch: Math.max(14, h.length + 4) }));
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, 'Students');
      const bytes = new Uint8Array(
        XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer,
      );
      const bucket = bucketFromEnv(secret);
      const key = `exports/${callerId}/${crypto.randomUUID()}.xlsx`;
      const put = await fetch(
        await bucket.sign('PUT', key, 60, { headers: { 'content-type': XLSX_MIME } }),
        { method: 'PUT', headers: { 'Content-Type': XLSX_MIME }, body: bytes as BodyInit },
      );
      if (!put.ok) throw new FunctionError('unknown');
      const url = await bucket.sign('GET', key, LINK_SECONDS, {
        query: { 'response-content-disposition': attachmentHeader('students-template.xlsx') },
      });
      return json({ url });
    }

    if (input.action === 'check') {
      let sheet;
      try {
        sheet = await readSheet(
          fromBase64(input.file_base64),
          input.file_name,
          inflate,
          MAX_ROWS + 1,
        );
      } catch (error) {
        if (error instanceof SheetError) {
          return json({ error: 'validation', hint: 'import_file' }, 400);
        }
        throw error;
      }
      const map = mapHeadings(sheet[0] ?? []);
      if (map.name === undefined || map.batch === undefined || map.parentPhone === undefined) {
        return json({ error: 'validation', hint: 'import_headings' }, 400);
      }

      const year = await asCaller
        .from('academic_years')
        .select('id')
        .eq('is_current', true)
        .maybeSingle();
      if (year.error || !year.data) throw new FunctionError('not_found');
      let query = asCaller
        .from('batches')
        .select('id, name, branch_id, classes(name)')
        .eq('academic_year_id', year.data.id)
        .eq('is_active', true);
      if (input.branch_id) query = query.eq('branch_id', input.branch_id);
      const batches = await query;
      if (batches.error) throw new FunctionError(fromDbError(batches.error));
      const refs: BatchRef[] = (batches.data ?? []).map((b) => {
        const cls = b.classes as { name: string } | { name: string }[] | null;
        return {
          id: b.id as string,
          name: b.name as string,
          branchId: b.branch_id as string,
          className: (Array.isArray(cls) ? cls[0]?.name : cls?.name) ?? '',
        };
      });

      const taken = await asCaller.rpc('usernames_taken', {
        p_names: usernameCandidates(sheet, map),
      });
      if (taken.error) throw new FunctionError(fromDbError(taken.error));
      const rows = checkRows(sheet, refs, new Set((taken.data as string[] | null) ?? []));
      return json({ rows });
    }

    // import
    const centre = await asCaller.rpc('my_centre_code');
    if (centre.error || typeof centre.data !== 'string') throw new FunctionError('not_allowed');
    const appDomain = secret('APP_DOMAIN');
    if (!appDomain) throw new Error('APP_DOMAIN is not set');
    const domain = centreLoginDomain(centre.data, appDomain);

    const results: ImportResult[] = [];
    for (const row of input.rows) {
      const result: ImportResult = { row: row.row, ok: false, username: row.username };
      const created = await admin.auth.admin.createUser({
        email: loginEmail(row.username, domain),
        password: temporaryPassword(),
        email_confirm: true,
      });
      if (created.error || !created.data.user) {
        result.error = created.error?.code === 'email_exists' ? 'username_taken' : 'unknown';
        results.push(result);
        continue;
      }
      const userId = created.data.user.id;
      const rows = await asCaller.rpc('create_account_rows', {
        p_user_id: userId,
        p_role: 'student',
        p_username: row.username,
        p_full_name: row.name,
        p_branch_ids: [row.branch_id],
        p_details: {
          batch_id: row.batch_id,
          parent_name: parentNameFor({ parentName: row.parent_name, name: row.name }),
          parent_phone: row.parent_phone,
        },
      });
      if (rows.error) {
        await admin.auth.admin.deleteUser(userId);
        const code = fromDbError(rows.error);
        result.error =
          code === 'conflict'
            ? 'username_taken'
            : code === 'not_allowed'
              ? 'not_allowed'
              : code === 'validation'
                ? 'validation'
                : 'unknown';
        results.push(result);
        continue;
      }
      result.ok = true;

      // Fees: the year's plan from the batch fee, opening balance = fees due.
      const fee = await asCaller
        .from('batch_fees')
        .select('batch_id')
        .eq('batch_id', row.batch_id)
        .maybeSingle();
      if (fee.data) {
        const plan = await asCaller.rpc('create_fee_plan', {
          p_student: userId,
          p_opening_due: row.fees_due_paise ?? 0,
        });
        if (plan.error) {
          result.feeNotSaved =
            fromDbError(plan.error) === 'not_allowed' ? 'not_allowed' : 'unknown';
        }
      } else if ((row.fees_due_paise ?? 0) > 0) {
        result.feeNotSaved = 'batch_fee_missing';
      }
      results.push(result);
    }
    return json({ results });
  }),
);
