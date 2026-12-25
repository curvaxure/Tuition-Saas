// Saving a text the app made (chat export, M4). Phones: the system share
// sheet with the text; the web version downloads a .txt file.
import { Share } from 'react-native';

export async function shareText(fileName: string, text: string): Promise<void> {
  await Share.share({ title: fileName, message: text });
}
