// Input of sign-file-url and the helpers it shares. Pure code: tested with
// Jest (src/services/__tests__/fileFunctions.test.ts). Which areas exist
// and who may use them is decided in SQL (begin_upload, files_select).
import { z } from 'npm:zod@4';

/** 10 MB (decided 2026-12-09); the database checks the same limit. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** Upload (PUT) links live 10 minutes. */
export const LINK_SECONDS = 600;
/**
 * View (GET) links live 2 minutes: a link cannot be taken back, so a file
 * deleted after a link was handed out stays reachable until it expires.
 * The app asks for a new link each time it opens a file (R2L-4).
 */
export const VIEW_LINK_SECONDS = 120;

const id = z.uuid();

export const signFileInput = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('upload'),
    area: z.string().regex(/^[a-z_]{1,30}$/),
    // null only for the organisation logo (area org_logo).
    branch_id: id.nullable().optional(),
    mime_type: z.string().min(1).max(100),
    size: z.int().min(1).max(MAX_FILE_BYTES),
    name: z.string().trim().min(1).max(200),
  }),
  z.object({ action: z.literal('confirm'), file_id: id }),
  z.object({ action: z.literal('view'), file_id: id, download: z.boolean().optional() }),
]);

export type SignFileInput = z.infer<typeof signFileInput>;

/** Content-Disposition for a download that keeps the original name. */
export function attachmentHeader(name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(name).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

/** Whether the object R2 holds matches what was declared. */
export function uploadMatches(
  declaredType: string,
  object: { size: number; type: string | null },
): boolean {
  const type = object.type?.split(';')[0].trim().toLowerCase();
  return object.size >= 1 && object.size <= MAX_FILE_BYTES && type === declaredType;
}

const ZIP = [0x50, 0x4b, 0x03, 0x04]; // DOCX, PPTX, XLSX
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]; // DOC, PPT, XLS
const ascii = (text: string) => Array.from(text, (c) => c.charCodeAt(0));

const SIGNATURES: Record<string, { at: number; bytes: number[] }[]> = {
  'application/pdf': [{ at: 0, bytes: ascii('%PDF') }],
  'image/jpeg': [{ at: 0, bytes: [0xff, 0xd8, 0xff] }],
  'image/png': [{ at: 0, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }],
  'image/webp': [
    { at: 0, bytes: ascii('RIFF') },
    { at: 8, bytes: ascii('WEBP') },
  ],
  'application/msword': [{ at: 0, bytes: OLE }],
  'application/vnd.ms-powerpoint': [{ at: 0, bytes: OLE }],
  'application/vnd.ms-excel': [{ at: 0, bytes: OLE }],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [
    { at: 0, bytes: ZIP },
  ],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': [
    { at: 0, bytes: ZIP },
  ],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': [{ at: 0, bytes: ZIP }],
};

/** Bytes to read from the start of an upload for startsLike(). */
export const SNIFF_BYTES = 16;

/**
 * Whether a file's first bytes match its declared type (PDF, image or
 * Office signature), so text or another file renamed is refused.
 */
export function startsLike(declaredType: string, head: Uint8Array): boolean {
  const rules = SIGNATURES[declaredType];
  if (!rules) return false;
  return rules.every(({ at, bytes }) => bytes.every((byte, i) => head[at + i] === byte));
}
