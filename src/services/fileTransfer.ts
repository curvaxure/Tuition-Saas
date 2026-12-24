// Moving file bytes on Android and iOS. React Native's fetch cannot read
// local file:// URIs on Android (it answers "File not found"), so reading
// sizes and uploading go through expo-file-system, which streams the file
// natively and reports progress. The web version is fileTransfer.web.ts.
import { createUploadTask, FileSystemUploadType, getInfoAsync } from 'expo-file-system/legacy';

import { AppError } from '@/lib/errors';

/** Size in bytes of a local file. */
export async function readSize(uri: string): Promise<number> {
  const info = await getInfoAsync(uri);
  if (!info.exists) throw new AppError('not_found');
  return info.size;
}

/** PUTs the file to a signed URL. */
export async function putFile(
  url: string,
  headers: Record<string, string>,
  uri: string,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  const task = createUploadTask(
    url,
    uri,
    { httpMethod: 'PUT', uploadType: FileSystemUploadType.BINARY_CONTENT, headers },
    ({ totalBytesSent, totalBytesExpectedToSend }) => {
      if (totalBytesExpectedToSend > 0) onProgress?.(totalBytesSent / totalBytesExpectedToSend);
    },
  );
  let result;
  try {
    result = await task.uploadAsync();
  } catch (error) {
    throw new AppError('network', { cause: error });
  }
  if (!result || result.status < 200 || result.status >= 300) {
    throw new AppError('unknown', { cause: new Error(`R2 PUT ${result?.status ?? 'none'}`) });
  }
}
