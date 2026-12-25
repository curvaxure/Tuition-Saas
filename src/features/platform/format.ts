import { formatRupees } from '@/lib/money';

/** "₹4.6L", "₹1.2Cr", or "₹46,000" below a lakh (console cards). */
export function compactRupees(paise: number): string {
  const rupees = paise / 100;
  if (Math.abs(rupees) >= 1_00_00_000) return `₹${(rupees / 1_00_00_000).toFixed(1)}Cr`;
  if (Math.abs(rupees) >= 1_00_000) return `₹${(rupees / 1_00_000).toFixed(1)}L`;
  return formatRupees(Math.round(rupees) * 100);
}
