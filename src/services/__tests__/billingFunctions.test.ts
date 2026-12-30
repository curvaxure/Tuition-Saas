/**
 * @jest-environment node
 */
// The pure parts of billing-checkout, razorpay-webhook and invoice-pdf
// (supabase/functions/_shared/razorpay.ts and invoice.ts).
import { createHmac } from 'node:crypto';

import { PDFDocument } from 'pdf-lib';

import {
  buildInvoicePdf,
  invoiceData,
  invoiceKey,
  limitsLine,
  type InvoiceData,
} from '../../../supabase/functions/_shared/invoice';
import {
  changeSubscription,
  checkoutInput,
  createSubscription,
  dayBefore,
  istDate,
  setSubscriptionQuantity,
  syncQuantity,
  keysFromEnv,
  paidVia,
  readNotes,
  totalCount,
  verifyWebhook,
  webhookEvent,
} from '../../../supabase/functions/_shared/razorpay';

const invoice: InvoiceData = {
  id: '0d000000-0000-4000-8000-000000000001',
  number: 'INV-2026-0012',
  issued_on: '2026-12-19',
  period_start: '2026-12-19',
  period_end: '2027-01-18',
  description: 'Institute plan, monthly',
  limits: { students: 300, branches: 3 },
  taxable_paise: 100000,
  cgst_paise: 9000,
  sgst_paise: 9000,
  igst_paise: 0,
  total_paise: 118000,
  status: 'paid',
  paid_via: 'UPI autopay',
  billed_to: {
    name: 'Demo Tuition Classes',
    address: 'Link Road, Mumbai',
    gstin: '27AAAAA0000A1Z5',
    state: 'Maharashtra',
  },
  supplier: {
    name: '[Your company name]',
    address: '[YOUR ADDRESS]',
    gstin: '[YOUR GSTIN]',
    state: 'Maharashtra',
    sac: '[SAC CODE]',
  },
  centre_id: '0c000000-0000-4000-8000-000000000001',
};

describe('razorpay webhook', () => {
  const secret = 'whsec_test';
  const body = JSON.stringify({ event: 'subscription.charged', payload: {} });
  const good = createHmac('sha256', secret).update(body).digest('hex');

  it('accepts the signature Razorpay makes', async () => {
    expect(await verifyWebhook(body, good, secret)).toBe(true);
  });

  it('refuses a wrong or missing signature', async () => {
    expect(await verifyWebhook(body, good.replace(/.$/, '0'), secret)).toBe(false);
    expect(await verifyWebhook(`${body} `, good, secret)).toBe(false);
    expect(await verifyWebhook(body, null, secret)).toBe(false);
  });

  it('reads a charged event', () => {
    const parsed = webhookEvent.parse({
      event: 'subscription.charged',
      payload: {
        subscription: {
          entity: {
            id: 'sub_1',
            status: 'active',
            plan_id: 'plan_A',
            current_start: 1,
            current_end: 2,
          },
        },
        payment: { entity: { id: 'pay_1', amount: 118000, method: 'upi', vpa: 'demo@okbank' } },
      },
    });
    expect(paidVia(parsed.payload.payment?.entity)).toBe('UPI autopay · demo@okbank');
  });

  it('names a card payment', () => {
    expect(
      paidVia({ id: 'p', amount: 1, method: 'card', card: { network: 'Visa', last4: '4242' } }),
    ).toBe('Visa ending 4242');
    expect(paidVia(undefined)).toBeNull();
  });

  it('reads our notes and ignores others', () => {
    expect(
      readNotes({
        centre_id: '0c000000-0000-4000-8000-000000000001',
        plan: 'growth',
        cycle: 'yearly',
      }),
    ).toEqual({
      centreId: '0c000000-0000-4000-8000-000000000001',
      plan: 'growth',
      cycle: 'yearly',
    });
    expect(readNotes([])).toBeNull();
  });

  it('turns Razorpay times into Indian dates', () => {
    // 2026-12-18T20:00:00Z is 19 Dec in India.
    expect(istDate(Date.UTC(2026, 11, 18, 20) / 1000)).toBe('2026-12-19');
    expect(dayBefore('2027-01-01')).toBe('2026-12-31');
  });
});

describe('checkout input', () => {
  it('takes the four actions', () => {
    expect(
      checkoutInput.safeParse({ action: 'subscribe', plan: 'growth', cycle: 'monthly' }).success,
    ).toBe(true);
    expect(checkoutInput.safeParse({ action: 'cancel' }).success).toBe(true);
    expect(
      checkoutInput.safeParse({ action: 'subscribe', plan: 'growth', cycle: 'weekly' }).success,
    ).toBe(false);
  });

  it('knows when payments are not set up', () => {
    expect(keysFromEnv(() => undefined)).toBeNull();
    expect(keysFromEnv((n) => (n === 'RAZORPAY_KEY_ID' ? 'rzp_test_1' : 's'))).toEqual({
      keyId: 'rzp_test_1',
      keySecret: 's',
    });
    expect(totalCount('yearly')).toBe(10);
  });

  it('refuses live keys unless the owner allows live payments', () => {
    const env = (allow?: string) => (n: string) =>
      n === 'RAZORPAY_KEY_ID' ? 'rzp_live_1' : n === 'RAZORPAY_ALLOW_LIVE' ? allow : 's';
    expect(keysFromEnv(env())).toBeNull();
    expect(keysFromEnv(env('yes'))).toBeNull();
    expect(keysFromEnv(env('true'))).toEqual({ keyId: 'rzp_live_1', keySecret: 's' });
  });
});

describe('invoice PDF', () => {
  it('describes the plan limits', () => {
    expect(limitsLine({ students: 300, branches: 3 })).toBe('Up to 300 students, 3 branches');
    expect(limitsLine({ students: null, branches: null })).toBe(
      'Any number of students, unlimited branches',
    );
    expect(limitsLine(null)).toBe('');
  });

  it('keeps the PDF under the centre', () => {
    expect(invoiceKey(invoice)).toBe(
      'invoices/0c000000-0000-4000-8000-000000000001/INV-2026-0012.pdf',
    );
  });

  it('makes one A4 page, with IGST or CGST/SGST', async () => {
    expect(invoiceData.safeParse(invoice).success).toBe(true);
    const bytes = await buildInvoicePdf(invoice);
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getTitle()).toBe('Tax invoice INV-2026-0012');
    const igst = await buildInvoicePdf({
      ...invoice,
      cgst_paise: 0,
      sgst_paise: 0,
      igst_paise: 18000,
    });
    expect((await PDFDocument.load(igst)).getPageCount()).toBe(1);
  });
});

describe('price per student', () => {
  const keys = { keyId: 'rzp_test_1', keySecret: 's' };
  const sent: { method: string; body: Record<string, unknown> }[] = [];
  const realFetch = global.fetch;
  beforeEach(() => {
    sent.length = 0;
    global.fetch = jest.fn((_url: unknown, init?: { method?: string; body?: string }) => {
      sent.push({ method: init?.method ?? 'GET', body: JSON.parse(init?.body ?? '{}') });
      return Promise.resolve(
        new Response(JSON.stringify({ id: 'sub_1', status: 'created', plan_id: 'plan_A' })),
      );
    }) as unknown as typeof fetch;
  });
  afterAll(() => {
    global.fetch = realFetch;
  });

  it('subscribes and changes plans for the billed students', async () => {
    await createSubscription(keys, { planId: 'plan_A', quantity: 60, totalCount: 120, notes: {} });
    await changeSubscription(keys, 'sub_1', 'plan_B', 'now', 75);
    expect(sent[0]?.body).toMatchObject({ plan_id: 'plan_A', quantity: 60 });
    expect(sent[1]?.body).toMatchObject({
      plan_id: 'plan_B',
      quantity: 75,
      schedule_change_at: 'now',
    });
  });

  it("bills the next cycle for today's students, at least one", async () => {
    await setSubscriptionQuantity(keys, 'sub_1', 82);
    await setSubscriptionQuantity(keys, 'sub_1', 0);
    expect(sent[0]).toEqual({
      method: 'PATCH',
      body: { quantity: 82, schedule_change_at: 'cycle_end', customer_notify: 0 },
    });
    expect(sent[1]?.body.quantity).toBe(1);
  });

  it('nightly sync sends the count and keeps a waiting downgrade', async () => {
    await syncQuantity(keys, {
      centre_id: 'c1',
      subscription_id: 'sub_1',
      quantity: 140,
      pending_plan_id: null,
    });
    await syncQuantity(keys, {
      centre_id: 'c2',
      subscription_id: 'sub_2',
      quantity: 35,
      pending_plan_id: 'plan_Small',
    });
    expect(sent[0]?.body).toEqual({
      quantity: 140,
      schedule_change_at: 'cycle_end',
      customer_notify: 0,
    });
    expect(sent[1]?.body).toMatchObject({
      plan_id: 'plan_Small',
      quantity: 35,
      schedule_change_at: 'cycle_end',
    });
  });
});
