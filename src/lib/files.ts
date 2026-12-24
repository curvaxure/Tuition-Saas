// Allowed uploads (architecture.md "Error Handling", decided 2026-12-09):
// the database and sign-file-url check the same list and limit.

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Type → extension, in the order shown to people. */
export const FILE_TYPES = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
} as const;

export type FileMimeType = keyof typeof FILE_TYPES;

export const IMAGE_TYPES: readonly FileMimeType[] = ['image/jpeg', 'image/png', 'image/webp'];
export const ALL_TYPES = Object.keys(FILE_TYPES) as FileMimeType[];

const BY_EXTENSION: Record<string, FileMimeType> = {
  ...Object.fromEntries(Object.entries(FILE_TYPES).map(([mime, ext]) => [ext, mime])),
  jpeg: 'image/jpeg',
};

/**
 * The allowed type of a picked file: the type the picker reported, or
 * else the one its extension names (some Android pickers report none or
 * application/octet-stream). Null when not allowed.
 */
export function fileTypeOf(name: string, reported?: string | null): FileMimeType | null {
  const type = reported?.split(';')[0].trim().toLowerCase();
  if (type && Object.hasOwn(FILE_TYPES, type)) return type as FileMimeType;
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase();
  return ext && Object.hasOwn(BY_EXTENSION, ext) ? BY_EXTENSION[ext] : null;
}

export function isImageType(type: string): boolean {
  return (IMAGE_TYPES as readonly string[]).includes(type);
}

/** "820 KB", "2.4 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
