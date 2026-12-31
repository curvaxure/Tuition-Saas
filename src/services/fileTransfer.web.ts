// Moving file bytes in the browser: picked files are blob: or data: URLs,
// which fetch reads; XMLHttpRequest reports upload progress.
import { AppError } from '@/lib/errors';

/** The browser says it is online (false where there is no such signal). */
export function browserOnline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === true;
}

/**
 * The PUT failed before any answer. With the browser online that is storage
 * refusing the request (a bucket without a CORS rule fails this way), not
 * a lost connection, so it gets the storage message.
 */
function noAnswer(what: string): AppError {
  return browserOnline()
    ? new AppError('storage_failed', { cause: new Error(`R2 PUT ${what} while online`) })
    : new AppError('network');
}

async function readBlob(uri: string): Promise<Blob> {
  try {
    return await (await fetch(uri)).blob();
  } catch (error) {
    throw new AppError('unknown', { cause: error });
  }
}

export async function readSize(uri: string): Promise<number> {
  return (await readBlob(uri)).size;
}

export async function putFile(
  url: string,
  headers: Record<string, string>,
  uri: string,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  const body = await readBlob(uri);
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress?.(event.loaded / event.total);
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : // Storage refused the file (not a permission problem of the person).
          reject(new AppError('storage_failed', { cause: new Error(`R2 PUT ${xhr.status}`) }));
    xhr.onerror = () => reject(noAnswer('failed'));
    xhr.ontimeout = () => reject(noAnswer('timed out'));
    xhr.send(body);
  });
}

/** A picked file's bytes as base64 (sheets sent to the import check). */
export async function readBase64(uri: string): Promise<string> {
  const bytes = new Uint8Array(await (await readBlob(uri)).arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}
