// reverse-payment (Unit 18): undoes a payment with a negative entry.
// reverse_payment() runs as the caller (Fees switch), checks the reason
// and that the payment was not reversed before, writes the audit log and
// tells the student (inbox, push and email).
import { clientsFor } from '../_shared/clients.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';
import { reversePaymentInput } from '../_shared/receipt.ts';

Deno.serve(
  handle(async (req) => {
    const parsed = reversePaymentInput.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const { asCaller } = await clientsFor(req);
    const reversed = await asCaller.rpc('reverse_payment', {
      p_payment: parsed.data.payment_id,
      p_reason: parsed.data.reason,
    });
    if (reversed.error) {
      return json(
        { error: fromDbError(reversed.error), hint: reversed.error.hint ?? null },
        fromDbError(reversed.error) === 'not_allowed' ? 403 : 400,
      );
    }
    return json({ reversal_id: reversed.data as string });
  }),
);
