// Native: a CSV is copied (no file download on phones); the answer is the
// message to show.
import * as Clipboard from 'expo-clipboard';

import i18n from '@/lib/i18n';

export function toCsv(rows: string[][]): string {
  return rows
    .map((row) =>
      row.map((cell) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(','),
    )
    .join('\n');
}

export async function downloadCsv(_name: string, rows: string[][]): Promise<string | null> {
  await Clipboard.setStringAsync(toCsv(rows));
  return i18n.t('platform.csvCopied');
}
