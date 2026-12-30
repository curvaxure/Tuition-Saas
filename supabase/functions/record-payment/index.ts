// record-payment (Unit 18): money received at the front desk.
//   record: record_payment() as the caller (Fees switch; it checks the
//           amount, mode and date and gives the receipt number), then the
//           receipt PDF is made, stored on R2, linked to the receipt and
//           emailed to the parent with the PDF attached; the student gets
//           an inbox item. The payment stands even if the PDF or email
//           fails: the answer says so and `pdf` can make it again.
//   pdf:    makes the PDF of a receipt the caller may see (again).
import { clientsFor } from '../_shared/clients.ts';
import { mailerFromEnv, receiptEmail } from '../_shared/email.ts';
import {
  FunctionError,
  fromDbError,
  handle,
  json,
  readJson,
  type ErrorCode,
} from '../_shared/http.ts';
import { bucketFromEnv, putObject } from '../_shared/r2.ts';
import {
  buildReceiptPdf,
  formatInr,
  recordPaymentInput,
  toBase64,
  type Logo,
  type ReceiptData,
} from '../_shared/receipt.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { secret } from '../_shared/env.ts';

type Bucket = ReturnType<typeof bucketFromEnv>;

async function loadLogo(bucket: Bucket, data: ReceiptData): Promise<Logo | undefined> {
  if (!data.logo_key || !data.logo_mime) return undefined;
  try {
    const response = await fetch(await bucket.sign('GET', data.logo_key, 60));
    if (!response.ok) return undefined;
    return { bytes: new Uint8Array(await response.arrayBuffer()), mime: data.logo_mime };
  } catch {
    return undefined;
  }
}

/** Makes, stores and links the PDF. Returns its bytes, or why it failed
 *  (storage_failed when R2 refused it, so a retry can say so). */
async function makePdf(
  admin: SupabaseClient,
  receiptId: string,
): Promise<{ data: ReceiptData; bytes: Uint8Array } | { failed: ErrorCode }> {
  const loaded = await admin.rpc('receipt_for_pdf', { p_receipt: receiptId });
  if (loaded.error || !loaded.data) {
    console.error('receipt_for_pdf', loaded.error);
    return { failed: 'unknown' };
  }
  const data = loaded.data as ReceiptData;
  try {
    const bucket = bucketFromEnv(secret);
    const bytes = await buildReceiptPdf(data, await loadLogo(bucket, data));
    const key = `${data.branch_id}/${data.academic_year_id}/receipt/${crypto.randomUUID()}.pdf`;
    await putObject(bucket, key, 'application/pdf', bytes as BodyInit);
    const attached = await admin.rpc('attach_receipt_file', {
      p_receipt: receiptId,
      p_key: key,
      p_size: bytes.length,
    });
    if (attached.error) throw new Error(attached.error.message);
    return { data, bytes };
  } catch (error) {
    console.error('receipt pdf', error);
    return { failed: error instanceof FunctionError ? error.code : 'unknown' };
  }
}

Deno.serve(
  handle(async (req) => {
    const parsed = recordPaymentInput.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const input = parsed.data;
    const { asCaller, admin } = await clientsFor(req);

    if (input.action === 'pdf') {
      // The caller must be able to read the receipt (Fees staff or the student).
      const seen = await asCaller
        .from('receipts')
        .select('id, file_id')
        .eq('id', input.receipt_id)
        .maybeSingle<{ id: string; file_id: string | null }>();
      if (seen.error) throw new FunctionError(fromDbError(seen.error));
      if (!seen.data) throw new FunctionError('not_found');
      // Made once: a receipt that has its PDF keeps it (audit L2).
      if (seen.data.file_id) return json({ receipt_id: input.receipt_id, pdf: true });
      const made = await makePdf(admin, input.receipt_id);
      // Asked for again on purpose: say when storage is the problem.
      if ('failed' in made && made.failed === 'storage_failed') {
        throw new FunctionError('storage_failed');
      }
      return json({ receipt_id: input.receipt_id, pdf: !('failed' in made) });
    }

    const recorded = await asCaller.rpc('record_payment', {
      p_plan: input.plan_id,
      p_amount: input.amount_paise,
      p_mode: input.mode,
      p_reference: input.reference || null,
      p_paid_on: input.paid_on ?? null,
      p_key: input.request_key ?? null,
    });
    if (recorded.error) {
      return json(
        { error: fromDbError(recorded.error), hint: recorded.error.hint ?? null },
        fromDbError(recorded.error) === 'not_allowed' ? 403 : 400,
      );
    }
    const row = (
      recorded.data as {
        payment_id: string;
        receipt_id: string;
        receipt_number: string;
        replayed: boolean;
      }[]
    )[0]!;

    // A retry of a payment already recorded: no new PDF, email or notice.
    if (row.replayed) {
      const receipt = await admin
        .from('receipts')
        .select('file_id')
        .eq('id', row.receipt_id)
        .single();
      return json({
        payment_id: row.payment_id,
        receipt_id: row.receipt_id,
        receipt_number: row.receipt_number,
        pdf: Boolean(receipt.data?.file_id),
        emailed: false,
      });
    }

    const result = await makePdf(admin, row.receipt_id);
    const made = 'failed' in result ? null : result;
    let emailed = false;
    let student: string | null = made?.data.student_id ?? null;
    let branch: string | null = made?.data.branch_id ?? null;
    if (!made) {
      const plan = await admin
        .from('fee_plans')
        .select('student_id, branch_id')
        .eq('id', input.plan_id)
        .single();
      student = plan.data?.student_id ?? null;
      branch = plan.data?.branch_id ?? null;
    }
    const amount = formatInr(input.amount_paise);

    if (made) {
      const to = await admin.rpc('email_of', { p_user: made.data.student_id });
      if (typeof to.data === 'string' && to.data) {
        try {
          const mailer = mailerFromEnv(secret);
          const sent = await mailer.send(
            receiptEmail(mailer.appName, to.data, {
              studentName: made.data.student_name,
              number: row.receipt_number,
              amount,
              pdf: {
                filename: `Receipt ${row.receipt_number.replace(/\//g, '-')}.pdf`,
                content: toBase64(made.bytes),
              },
            }),
          );
          emailed = sent.ok;
          if (!sent.ok) console.error('receipt email', sent.error);
        } catch (error) {
          console.error('receipt email', error);
        }
      }
    }

    // Inbox (and push). Email only here when the receipt email above did not go.
    if (student) {
      const noted = await admin.rpc('notify', {
        p_user: student,
        p_kind: 'fee_receipt',
        p_title: `Fee received: ${amount}`,
        p_body: `Receipt ${row.receipt_number}. Thank you.`,
        p_data: { screen: '/student/me/fees' },
        p_branch: branch,
        p_email: !emailed,
      });
      if (noted.error) console.error('notify', noted.error);
    }

    return json({
      payment_id: row.payment_id,
      receipt_id: row.receipt_id,
      receipt_number: row.receipt_number,
      pdf: made !== null,
      // Why the PDF is missing, when it is (the payment stands either way).
      ...('failed' in result ? { pdf_error: result.failed } : {}),
      emailed,
    });
  }),
);
