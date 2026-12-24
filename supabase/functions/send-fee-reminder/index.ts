// send-fee-reminder (Unit 19): the only way a student or parent is told
// about a pending fee. An Admin with the Fees switch picks students on the
// Dues tab; send_fee_reminders() runs as the caller, checks the switch,
// skips students with nothing due or reminded today, logs each reminder
// and queues the inbox item, push and parent email. Never scheduled.
import { clientsFor } from '../_shared/clients.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';
import { sendReminderInput } from '../_shared/receipt.ts';

Deno.serve(
  handle(async (req) => {
    const parsed = sendReminderInput.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const { asCaller } = await clientsFor(req);
    const sent = await asCaller.rpc('send_fee_reminders', { p_plans: parsed.data.plan_ids });
    if (sent.error) throw new FunctionError(fromDbError(sent.error));
    const rows = sent.data as { plan_id: string; sent: boolean; skipped: string | null }[];
    return json({
      sent: rows.filter((row) => row.sent).length,
      skipped: rows
        .filter((row) => !row.sent)
        .map((row) => ({ plan_id: row.plan_id, reason: row.skipped })),
    });
  }),
);
