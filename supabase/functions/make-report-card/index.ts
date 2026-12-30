// make-report-card (Unit 32): report card PDFs for an exam.
//   report_card_targets() as the caller decides who may (Academics,
//   results published, not a past year) and for which students. For each
//   student the data is read, the PDF made and stored on R2, then linked
//   by attach_report_card() (which tells the student the first time).
//   A student whose PDF fails is listed in `failed`; the others stand.
//   When none could be stored because R2 refused them, the answer is
//   storage_failed (502) so the app can say the files couldn't be saved.
import { clientsFor } from '../_shared/clients.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';
import { bucketFromEnv, putObject } from '../_shared/r2.ts';
import type { Logo } from '../_shared/receipt.ts';
import {
  buildReportCardPdf,
  makeReportCardInput,
  type ReportCardData,
} from '../_shared/reportCard.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { secret } from '../_shared/env.ts';

type Bucket = ReturnType<typeof bucketFromEnv>;

// PDFs made at the same time.
const AT_ONCE = 4;

async function loadLogo(bucket: Bucket, data: ReportCardData): Promise<Logo | undefined> {
  if (!data.logo_key || !data.logo_mime) return undefined;
  try {
    const response = await fetch(await bucket.sign('GET', data.logo_key, 60));
    if (!response.ok) return undefined;
    return { bytes: new Uint8Array(await response.arrayBuffer()), mime: data.logo_mime };
  } catch {
    return undefined;
  }
}

async function makeOne(
  admin: SupabaseClient,
  bucket: Bucket,
  examId: string,
  studentId: string,
  callerId: string,
  logos: Map<string, Promise<Logo | undefined>>,
): Promise<'made' | 'storage_failed' | 'failed'> {
  try {
    const loaded = await admin.rpc('report_card_for_pdf', {
      p_exam: examId,
      p_student: studentId,
    });
    if (loaded.error || !loaded.data) throw new Error(loaded.error?.message ?? 'no data');
    const data = loaded.data as ReportCardData;
    const logoKey = data.logo_key ?? '';
    if (!logos.has(logoKey)) logos.set(logoKey, loadLogo(bucket, data));
    const bytes = await buildReportCardPdf(data, await logos.get(logoKey));
    const key = `${data.branch_id}/${data.academic_year_id}/report_card/${crypto.randomUUID()}.pdf`;
    await putObject(bucket, key, 'application/pdf', bytes as BodyInit);
    const attached = await admin.rpc('attach_report_card', {
      p_exam: examId,
      p_student: studentId,
      p_key: key,
      p_size: bytes.length,
      p_by: callerId,
    });
    if (attached.error) throw new Error(attached.error.message);
    return 'made';
  } catch (error) {
    console.error('report card', studentId, error);
    return error instanceof FunctionError && error.code === 'storage_failed'
      ? 'storage_failed'
      : 'failed';
  }
}

Deno.serve(
  handle(async (req) => {
    const parsed = makeReportCardInput.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const input = parsed.data;
    const { asCaller, admin, callerId } = await clientsFor(req);

    const targets = await asCaller.rpc('report_card_targets', {
      p_exam: input.exam_id,
      p_students: input.student_ids ?? null,
    });
    if (targets.error) {
      const code = fromDbError(targets.error);
      return json(
        { error: code, hint: targets.error.hint ?? null },
        code === 'not_allowed' ? 403 : 400,
      );
    }
    const students = (targets.data as string[] | null) ?? [];

    const bucket = bucketFromEnv(secret);
    const logos = new Map<string, Promise<Logo | undefined>>();
    const failed: string[] = [];
    let storageFailed = false;
    for (let i = 0; i < students.length; i += AT_ONCE) {
      const group = students.slice(i, i + AT_ONCE);
      const done = await Promise.all(
        group.map((id) => makeOne(admin, bucket, input.exam_id, id, callerId, logos)),
      );
      done.forEach((outcome, index) => {
        if (outcome !== 'made') failed.push(group[index]!);
        if (outcome === 'storage_failed') storageFailed = true;
      });
    }
    // Nothing could be stored: say the files couldn't be saved, not "some failed".
    if (storageFailed && failed.length === students.length) {
      throw new FunctionError('storage_failed');
    }
    return json({ made: students.length - failed.length, failed });
  }),
);
