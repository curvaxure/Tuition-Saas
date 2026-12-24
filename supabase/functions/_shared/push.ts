// Expo push (Unit 12). Sending needs no key; the tokens come from the
// app once push registration exists (Unit 12d). Web Push tokens are
// skipped until then. Pure parts tested with Jest.

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
}

export interface PushResult {
  /** Tokens Expo says no longer work; remove them. */
  dead: string[];
  /** True when at least one device accepted the message. */
  delivered: boolean;
  error: string | null;
}

export function isExpoToken(token: string): boolean {
  return /^Expo(nent)?PushToken\[[^\]]+\]$/.test(token);
}

/** Push title: a student's first name first, for siblings on one phone. */
export function pushTitle(title: string, firstName: string, isStudent: boolean): string {
  return isStudent && firstName ? `${firstName}: ${title}` : title;
}

interface Ticket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

export function readTickets(tokens: string[], tickets: Ticket[]): PushResult {
  const dead: string[] = [];
  let delivered = false;
  let error: string | null = null;
  tickets.forEach((ticket, i) => {
    if (ticket.status === 'ok') delivered = true;
    else if (ticket.details?.error === 'DeviceNotRegistered') dead.push(tokens[i]);
    else error = ticket.message ?? ticket.details?.error ?? 'push error';
  });
  return { dead, delivered, error };
}

export async function sendExpoPush(messages: PushMessage[]): Promise<PushResult> {
  if (messages.length === 0) return { dead: [], delivered: false, error: 'no device' };
  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(messages.map((m) => ({ ...m, sound: 'default' }))),
  });
  if (!response.ok) return { dead: [], delivered: false, error: `Expo ${response.status}` };
  const body = (await response.json()) as { data?: Ticket[] };
  return readTickets(
    messages.map((m) => m.to),
    body.data ?? [],
  );
}
