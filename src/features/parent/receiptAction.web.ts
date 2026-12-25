/** The web prints the page (canvas W-P-Receipt "Print"). */
export const RECEIPT_ACTION: 'share' | 'print' = 'print';

export async function receiptAction(_text: string): Promise<void> {
  if (typeof window !== 'undefined') window.print();
}
