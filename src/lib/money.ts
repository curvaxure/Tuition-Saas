// Money is stored as whole paise (bigint in the database); screens show
// and take rupees.

/**
 * "₹1,25,000" or "₹600.50" (Indian digit grouping). With paise there are
 * always two decimals: "₹1,500.50", never "₹1,500.5".
 */
export function formatRupees(paise: number): string {
  const decimals = paise % 100 === 0 ? 0 : 2;
  return `₹${(paise / 100).toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

/** Rupees as typed: digits, optionally a dot and up to two more digits. */
export const RUPEES_PATTERN = /^\d{1,9}(\.\d{1,2})?$/;

/** "600.5" → 60050. Assumes the text matches RUPEES_PATTERN. */
export function rupeesToPaise(text: string): number {
  const [whole = '0', fraction = ''] = text.trim().split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

/** 60050 → "600.50"; 60000 → "600" (for a text field). */
export function paiseToRupeesText(paise: number): string {
  const whole = Math.floor(paise / 100);
  const fraction = paise % 100;
  return fraction ? `${whole}.${String(fraction).padStart(2, '0')}` : String(whole);
}
