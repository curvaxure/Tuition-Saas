// Opens a stored file, or any link made on demand, in a new browser tab.
// The tab is opened before the link is fetched, inside the click, so
// pop-up blockers allow it.
import { getFileLink } from './fileService';

export async function openLink(load: () => Promise<string>): Promise<void> {
  const tab = window.open('about:blank', '_blank');
  try {
    const url = await load();
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.assign(url);
    }
  } catch (error) {
    tab?.close();
    throw error;
  }
}

export async function openFile(fileId: string): Promise<void> {
  await openLink(async () => (await getFileLink(fileId)).url);
}
