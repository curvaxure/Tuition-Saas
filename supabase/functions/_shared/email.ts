// Email through Resend (Unit 12). The sender comes from the EMAIL_FROM
// secret ("App name <noreply@mail.example.com>"); its display name is the
// app name used in the text. Building the messages is pure code, tested
// with Jest (src/services/__tests__/emailFunctions.test.ts).
import { type EnvGetter, trimmedGetter } from './env.ts';

export interface Email {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Files sent with the email (base64 content), e.g. a receipt PDF. */
  attachments?: { filename: string; content: string }[];
}

export interface Mailer {
  appName: string;
  send(email: Email): Promise<{ ok: true } | { ok: false; error: string }>;
}

/** "Demo Tuition <noreply@…>" → "Demo Tuition"; a bare address → "". */
export function appNameFrom(emailFrom: string): string {
  const match = /^\s*"?([^"<]*?)"?\s*<[^>]+>\s*$/.exec(emailFrom);
  return match?.[1]?.trim() ?? '';
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface Block {
  /** Paragraphs of plain text. */
  lines: string[];
  /** Label and value pairs shown in a box (username, password). */
  facts?: [string, string][];
  /** One button (and its URL as text below it). */
  action?: { label: string; url: string };
  footer: string;
}

/** Plain text and simple HTML from the same parts. */
function render(appName: string, subject: string, to: string, block: Block): Email {
  const text = [
    ...block.lines,
    ...(block.facts ?? []).map(([label, value]) => `${label}: ${value}`),
    ...(block.action ? [`${block.action.label}: ${block.action.url}`] : []),
    '',
    block.footer,
    `${appName}`,
  ].join('\n\n');

  const p = (line: string) =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:#1c1917">${escapeHtml(line)}</p>`;
  const facts = block.facts?.length
    ? `<table role="presentation" style="margin:0 0 16px;border-collapse:collapse;background:#f5f5f4;border-radius:8px">${block.facts
        .map(
          ([label, value]) =>
            `<tr><td style="padding:8px 16px;font-size:14px;color:#57534e">${escapeHtml(label)}</td><td style="padding:8px 16px;font-size:16px;font-family:monospace;color:#1c1917">${escapeHtml(value)}</td></tr>`,
        )
        .join('')}</table>`
    : '';
  const action = block.action
    ? `<p style="margin:0 0 16px"><a href="${escapeHtml(block.action.url)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#1c1917;color:#ffffff;font-size:16px;font-weight:600;text-decoration:none">${escapeHtml(block.action.label)}</a></p><p style="margin:0 0 16px;font-size:13px;line-height:20px;color:#57534e;word-break:break-all">${escapeHtml(block.action.url)}</p>`
    : '';
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#ffffff;font-family:Arial,Helvetica,sans-serif"><div style="max-width:520px">${block.lines
    .map(p)
    .join(
      '',
    )}${facts}${action}<p style="margin:24px 0 0;font-size:13px;line-height:20px;color:#57534e">${escapeHtml(block.footer)}<br>${escapeHtml(appName)}</p></div></body></html>`;
  return { to, subject, text, html };
}

export function loginDetailsEmail(
  appName: string,
  to: string,
  input: { fullName: string; username: string; password: string; isStudent: boolean },
): Email {
  const who = input.isStudent ? `${input.fullName}'s` : 'your';
  return render(appName, `${appName}: login details`, to, {
    lines: [
      `Here are ${who} login details for the ${appName} app.`,
      'At the first sign-in the app asks for a new password. Keep these details private.',
    ],
    facts: [
      ['Username', input.username],
      ['Temporary password', input.password],
    ],
    footer: 'If you did not expect this email, tell the centre.',
  });
}

export function resetEmail(
  appName: string,
  to: string,
  input: { fullName: string; username: string; link: string },
): Email {
  return render(appName, `${appName}: reset your password`, to, {
    lines: [
      `Someone asked to reset the password of ${input.fullName} (username ${input.username}).`,
      'Use the button within one hour to choose a new password. The link works once.',
    ],
    action: { label: 'Choose a new password', url: input.link },
    footer: 'If you did not ask for this, ignore this email; the password stays the same.',
  });
}

export function notificationEmail(
  appName: string,
  to: string,
  input: { firstName: string; title: string; body: string; isStudent: boolean },
): Email {
  return render(appName, input.isStudent ? `${input.firstName}: ${input.title}` : input.title, to, {
    lines: [input.body],
    footer: `Open the ${appName} app for details.`,
  });
}

/** The fee receipt, with its PDF attached (Unit 18). */
export function receiptEmail(
  appName: string,
  to: string,
  input: {
    studentName: string;
    number: string;
    amount: string;
    pdf: { filename: string; content: string };
  },
): Email {
  const email = render(appName, `${appName}: fee receipt ${input.number}`, to, {
    lines: [
      `We received ${input.amount} towards ${input.studentName}'s fees. Thank you.`,
      'The receipt is attached. You can also see it in the app under Me, My fees.',
    ],
    facts: [
      ['Receipt', input.number],
      ['Amount', input.amount],
    ],
    footer: 'If anything on the receipt is wrong, tell the centre.',
  });
  return { ...email, attachments: [input.pdf] };
}

/** Resend, from the RESEND_API_KEY and EMAIL_FROM secrets. */
export function mailerFromEnv(rawGet: EnvGetter): Mailer {
  const get = trimmedGetter(rawGet);
  const key = get('RESEND_API_KEY');
  const from = get('EMAIL_FROM');
  if (!key || !from) throw new Error('RESEND_API_KEY or EMAIL_FROM is not set');
  return {
    appName: appNameFrom(from) || 'Tuition',
    async send(email) {
      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from,
            to: [email.to],
            subject: email.subject,
            text: email.text,
            html: email.html,
            ...(email.attachments?.length ? { attachments: email.attachments } : {}),
          }),
        });
        if (response.ok) return { ok: true };
        const body = await response.text().catch(() => '');
        return { ok: false, error: `Resend ${response.status}: ${body.slice(0, 200)}` };
      } catch (error) {
        return { ok: false, error: `Resend unreachable: ${String(error).slice(0, 200)}` };
      }
    },
  };
}
