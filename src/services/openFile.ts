// Opens a stored file with the system (native). iOS shows PDFs and Office
// files in the in-app browser; Android browsers cannot show them inline,
// so Android downloads the file with its name and the system opens it.
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { getFileLink } from './fileService';

/** Opens a link made on demand (an export that downloads as a file). */
export async function openLink(load: () => Promise<string>): Promise<void> {
  const url = await load();
  if (Platform.OS === 'android') await Linking.openURL(url);
  else await WebBrowser.openBrowserAsync(url);
}

export async function openFile(fileId: string): Promise<void> {
  const android = Platform.OS === 'android';
  const link = await getFileLink(fileId, android);
  if (android) await Linking.openURL(link.url);
  else await WebBrowser.openBrowserAsync(link.url);
}
