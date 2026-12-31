// Moving file bytes on Android and iOS. React Native's fetch cannot read
// local file:// URIs on Android (it answers "File not found"), so reading
// sizes and uploading go through expo-file-system, which streams the file
// natively and reports progress. The web version is fileTransfer.web.ts.
import {
  createUploadTask,
  EncodingType,
  FileSystemUploadType,
  getInfoAsync,
  readAsStringAsync,
} from 'expo-file-system/legacy';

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
    // Storage refused the file (not a permission problem of the person).
    throw new AppError('storage_failed', {
      cause: new Error(`R2 PUT ${result?.status ?? 'none'}`),
    });
  }
}

/** A local file's bytes as base64 (sheets sent to the import check). */
export async function readBase64(uri: string): Promise<string> {
  try {
    return await readAsStringAsync(uri, { encoding: EncodingType.Base64 });
  } catch (error) {
    throw new AppError('not_found', { cause: error });
  }
}

/** Web only: the browser's online signal. The apps have none, so false. */
export function browserOnline(): boolean {
  return false;
}
