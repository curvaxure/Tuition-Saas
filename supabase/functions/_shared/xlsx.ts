// A small reader for the first sheet of an .xlsx file, and for CSV (SaaS unit
// M1d, student import). We read only cell text: no formulas, styles or
// dates. Our own code on purpose: the npm copy of SheetJS has known
// advisories about reading files. Pure code: runs in Deno and in Jest; the
// caller passes the raw-deflate inflater (DecompressionStream in Deno, zlib
// in tests).

export type Inflate = (bytes: Uint8Array) => Promise<Uint8Array>;

/** Rows of cell text; empty cells are ''. */
export type Sheet = string[][];

export class SheetError extends Error {}

const decoder = new TextDecoder();

function u16(b: Uint8Array, at: number): number {
  return b[at]! | (b[at + 1]! << 8);
}
function u32(b: Uint8Array, at: number): number {
  return (b[at]! | (b[at + 1]! << 8) | (b[at + 2]! << 16) | (b[at + 3]! << 24)) >>> 0;
}

interface ZipEntry {
  name: string;
  method: number;
  size: number;
  offset: number;
}

/** The central directory of a zip file (no zip64: sheets are small). */
function zipEntries(zip: Uint8Array): Map<string, ZipEntry> {
  let end = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65557); i--) {
    if (u32(zip, i) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new SheetError('not a zip file');
  const count = u16(zip, end + 10);
  let at = u32(zip, end + 16);
  const entries = new Map<string, ZipEntry>();
  for (let n = 0; n < count; n++) {
    if (u32(zip, at) !== 0x02014b50) throw new SheetError('bad zip directory');
    const method = u16(zip, at + 10);
    const size = u32(zip, at + 20);
    const nameLength = u16(zip, at + 28);
    const extraLength = u16(zip, at + 30);
    const commentLength = u16(zip, at + 32);
    const offset = u32(zip, at + 42);
    const name = decoder.decode(zip.subarray(at + 46, at + 46 + nameLength));
    entries.set(name, { name, method, size, offset });
    at += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

async function readEntry(zip: Uint8Array, entry: ZipEntry, inflate: Inflate): Promise<string> {
  const at = entry.offset;
  if (u32(zip, at) !== 0x04034b50) throw new SheetError('bad zip entry');
  const start = at + 30 + u16(zip, at + 26) + u16(zip, at + 28);
  const data = zip.subarray(start, start + entry.size);
  if (entry.method === 0) return decoder.decode(data);
  if (entry.method === 8) return decoder.decode(await inflate(data));
  throw new SheetError('unsupported zip compression');
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function decodeXml(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-z]+);/g, (whole, code: string) => {
    if (code.startsWith('#x')) return String.fromCodePoint(parseInt(code.slice(2), 16));
    if (code.startsWith('#')) return String.fromCodePoint(parseInt(code.slice(1), 10));
    return ENTITIES[code] ?? whole;
  });
}

/** All <t> text inside a fragment (shared strings may be split in runs). */
function textOf(fragment: string): string {
  let out = '';
  for (const m of fragment.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) out += m[1];
  return decodeXml(out);
}

/** "C" → 2, "AA" → 26. */
export function columnIndex(ref: string): number {
  const letters = /^[A-Z]+/.exec(ref)?.[0] ?? 'A';
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function attr(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
}

/** The first sheet's cells as text, at most `maxRows` rows. */
export async function readXlsx(zip: Uint8Array, inflate: Inflate, maxRows: number): Promise<Sheet> {
  const entries = zipEntries(zip);
  const get = async (name: string) => {
    const entry = entries.get(name);
    return entry ? readEntry(zip, entry, inflate) : null;
  };

  // The first sheet in the workbook, through its relationship.
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const workbook = await get('xl/workbook.xml');
  const rels = await get('xl/_rels/workbook.xml.rels');
  const firstSheet = workbook ? /<sheet\s[^>]*>/.exec(workbook)?.[0] : undefined;
  const relId = firstSheet ? attr(firstSheet, 'r:id') : undefined;
  if (relId && rels) {
    for (const m of rels.matchAll(/<Relationship\s[^>]*>/g)) {
      if (attr(m[0], 'Id') === relId) {
        const target = attr(m[0], 'Target') ?? '';
        sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target}`;
      }
    }
  }
  const sheetXml = await get(sheetPath);
  if (!sheetXml) throw new SheetError('no sheet');

  const shared: string[] = [];
  const strings = await get('xl/sharedStrings.xml');
  if (strings) {
    for (const m of strings.matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(textOf(m[1]!));
  }

  const rows: Sheet = [];
  for (const rowMatch of sheetXml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const rowNumber = Number(attr(rowMatch[0], 'r') ?? rows.length + 1);
    if (rowNumber > maxRows) throw new SheetError('too many rows');
    const cells: string[] = [];
    for (const cell of rowMatch[2]!.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const tag = `<c${cell[1]}>`;
      const ref = attr(tag, 'r');
      const index = ref ? columnIndex(ref) : cells.length;
      const type = attr(tag, 't');
      const body = cell[2] ?? '';
      const value = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      let text = '';
      if (type === 's') text = shared[Number(value)] ?? '';
      else if (type === 'inlineStr') text = textOf(body);
      else if (value !== undefined) text = decodeXml(value);
      while (cells.length < index) cells.push('');
      cells[index] = text.trim();
    }
    while (rows.length < rowNumber - 1) rows.push([]);
    rows[rowNumber - 1] = cells;
  }
  return rows;
}

/** CSV (comma or semicolon, quotes as in RFC 4180). */
export function readCsv(text: string, maxRows: number): Sheet {
  const clean = text.replace(/^\uFEFF/, '');
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? '';
  const sep =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: Sheet = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]!;
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell.trim());
      rows.push(row);
      if (rows.length > maxRows) throw new SheetError('too many rows');
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }
  if (rows.length > maxRows) throw new SheetError('too many rows');
  return rows;
}

/** The sheet in an uploaded file, by its name (.xlsx or .csv). */
export async function readSheet(
  bytes: Uint8Array,
  fileName: string,
  inflate: Inflate,
  maxRows: number,
): Promise<Sheet> {
  if (/\.csv$/i.test(fileName)) return readCsv(decoder.decode(bytes), maxRows);
  if (/\.xlsx$/i.test(fileName)) return readXlsx(bytes, inflate, maxRows);
  throw new SheetError('unsupported file');
}
