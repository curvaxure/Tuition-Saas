import { Share } from 'react-native';

/** Phones share the receipt's summary as text (canvas P-Receipt "Share"). */
export const RECEIPT_ACTION: 'share' | 'print' = 'share';

export async function receiptAction(text: string): Promise<void> {
  await Share.share({ message: text });
}
