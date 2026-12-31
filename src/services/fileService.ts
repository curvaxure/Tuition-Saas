// Files on R2 (Unit 09) through the sign-file-url Edge Function: the
// bytes go straight to R2 with a 10-minute signed link; the database only
// keeps the key. See context/specs/09-files.md.
import { AppError } from '@/lib/errors';
import { fileTypeOf, MAX_FILE_BYTES, type FileMimeType } from '@/lib/files';

import { putFile } from './fileTransfer';
import { invokeFunction } from './functions';

/** Where a file belongs; each later unit adds its own. */
export type FileArea =
  'logo' | 'org_logo' | 'content' | 'submission' | 'announcement' | 'doubt' | 'avatar' | 'chat';

export interface LocalFile {
  /** file://, content://, blob: or data: URI from a picker. */
  uri: string;
  name: string;
  /** What the picker reported; checked again from the name. */
  mimeType?: string | null;
  size: number;
}

export interface UploadTarget {
  area: FileArea;
  /** null only for the organisation logo (org_logo). */
  branchId: string | null;
  /** Types allowed here (default: all allowed types). */
  types?: readonly FileMimeType[];
}

export interface FileLink {
  url: string;
  mimeType: FileMimeType;
  name: string;
  size: number;
  /** When the link stops working (ms since epoch). */
  expiresAt: number;
}

interface UploadTicket {
  file_id: string;
  url: string;
  headers: Record<string, string>;
}

/** Throws AppError file_type or file_too_large; returns the type to send. */
export function checkFile(file: LocalFile, types?: readonly FileMimeType[]): FileMimeType {
  const type = fileTypeOf(file.name, file.mimeType);
  if (!type || (types && !types.includes(type))) throw new AppError('file_type');
  if (file.size > MAX_FILE_BYTES) throw new AppError('file_too_large');
  if (file.size < 1) throw new AppError('file_type');
  return type;
}

/** Uploads a file and returns its id once R2 holds it and the row is ready. */
export async function uploadFile(
  file: LocalFile,
  target: UploadTarget,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  const type = checkFile(file, target.types);
  const ticket = await invokeFunction<UploadTicket>('sign-file-url', {
    action: 'upload',
    area: target.area,
    branch_id: target.branchId,
    mime_type: type,
    size: file.size,
    name: file.name,
  });
  await putFile(ticket.url, ticket.headers, file.uri, onProgress);
  await invokeFunction('sign-file-url', { action: 'confirm', file_id: ticket.file_id });
  onProgress?.(1);
  return ticket.file_id;
}

/** A short-lived (2-minute) link to view (or, with download, save) a file. */
export async function getFileLink(fileId: string, download = false): Promise<FileLink> {
  const startedAt = Date.now();
  const link = await invokeFunction<{
    url: string;
    mime_type: FileMimeType;
    name: string;
    size: number;
    expires_in: number;
  }>('sign-file-url', { action: 'view', file_id: fileId, download });
  return {
    url: link.url,
    mimeType: link.mime_type,
    name: link.name,
    size: link.size,
    expiresAt: startedAt + link.expires_in * 1000,
  };
}
