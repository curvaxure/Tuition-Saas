// Moving file bytes in the browser: picked files are blob: or data: URLs,
// which fetch reads; XMLHttpRequest reports upload progress.
import { AppError } from '@/lib/errors';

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
        : reject(new AppError('unknown', { cause: new Error(`R2 PUT ${xhr.status}`) }));
    xhr.onerror = () => reject(new AppError('network'));
    xhr.ontimeout = () => reject(new AppError('network'));
    xhr.send(body);
  });
}
