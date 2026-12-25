// The pure parts of import-students (supabase/functions/_shared): reading
// xlsx and CSV, and the row checks.
import { deflateRawSync, inflateRawSync } from 'node:zlib';

import {
  checkRows,
  mapHeadings,
  parentNameFor,
  parseRupees,
  usernameCandidates,
  usernameFromName,
  type BatchRef,
} from '../../../supabase/functions/_shared/studentImport';
import {
  SheetError,
  columnIndex,
  readCsv,
  readSheet,
  readXlsx,
} from '../../../supabase/functions/_shared/xlsx';

const inflate = async (bytes: Uint8Array) => new Uint8Array(inflateRawSync(bytes));
const encoder = new TextEncoder();

/** A zip file (stored or deflated entries); CRCs are not checked by the reader. */
function makeZip(files: Record<string, string>, deflate: boolean): Uint8Array {
  const parts: number[] = [];
  const central: number[] = [];
  const push16 = (a: number[], n: number) => a.push(n & 0xff, (n >> 8) & 0xff);
  const push32 = (a: number[], n: number) =>
    a.push(n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >>> 24) & 0xff);
  let count = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = encoder.encode(text);
    const data = deflate ? new Uint8Array(deflateRawSync(raw)) : raw;
    const nameBytes = encoder.encode(name);
    const offset = parts.length;
    push32(parts, 0x04034b50);
    push16(parts, 20);
    push16(parts, 0);
    push16(parts, deflate ? 8 : 0);
    push32(parts, 0);
    push32(parts, 0);
    push32(parts, data.length);
    push32(parts, raw.length);
    push16(parts, nameBytes.length);
    push16(parts, 0);
    parts.push(...nameBytes, ...data);
    push32(central, 0x02014b50);
    push16(central, 20);
    push16(central, 20);
    push16(central, 0);
    push16(central, deflate ? 8 : 0);
    push32(central, 0);
    push32(central, 0);
    push32(central, data.length);
    push32(central, raw.length);
    push16(central, nameBytes.length);
    push16(central, 0);
    push16(central, 0);
    push16(central, 0);
    push16(central, 0);
    push32(central, 0);
    push32(central, offset);
    central.push(...nameBytes);
    count++;
  }
  const centralStart = parts.length;
  const end: number[] = [];
  push32(end, 0x06054b50);
  push16(end, 0);
  push16(end, 0);
  push16(end, count);
  push16(end, count);
  push32(end, central.length);
  push32(end, centralStart);
  push16(end, 0);
  return new Uint8Array([...parts, ...central, ...end]);
}

const WORKBOOK = {
  'xl/workbook.xml':
    '<workbook><sheets><sheet name="Students" sheetId="1" r:id="rId7"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels':
    '<Relationships><Relationship Id="rId7" Type="x" Target="worksheets/data.xml"/></Relationships>',
  'xl/sharedStrings.xml':
    '<sst><si><t>Name</t></si><si><t>Batch</t></si><si><r><t>Aarav </t></r><r><t>Joshi</t></r></si><si><t>9 Morning &amp; more</t></si></sst>',
  'xl/worksheets/data.xml':
    '<worksheet><sheetData>' +
    '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row>' +
    '<row r="3"><c r="A3" t="s"><v>2</v></c><c r="B3"><v>9876543210</v></c><c r="C3" t="s"><v>3</v></c><c r="D3" t="inlineStr"><is><t>inline</t></is></c></row>' +
    '</sheetData></worksheet>',
};

describe('xlsx reader', () => {
  it.each([false, true])('reads the first sheet (deflated: %s)', async (deflate) => {
    const sheet = await readXlsx(makeZip(WORKBOOK, deflate), inflate, 100);
    expect(sheet).toEqual([
      ['Name', '', 'Batch'],
      [],
      ['Aarav Joshi', '9876543210', '9 Morning & more', 'inline'],
    ]);
  });

  it('refuses too many rows and files that are not sheets', async () => {
    await expect(readXlsx(makeZip(WORKBOOK, false), inflate, 2)).rejects.toThrow(SheetError);
    await expect(readSheet(new Uint8Array([1, 2, 3]), 'a.xlsx', inflate, 10)).rejects.toThrow(
      SheetError,
    );
    await expect(readSheet(new Uint8Array(), 'a.pdf', inflate, 10)).rejects.toThrow(SheetError);
  });

  it('turns column letters into indexes', () => {
    expect(columnIndex('A1')).toBe(0);
    expect(columnIndex('C12')).toBe(2);
    expect(columnIndex('AA3')).toBe(26);
  });

  it('reads CSV with quotes, semicolons and a BOM', () => {
    expect(readCsv('\uFEFFName,Batch\r\n"Joshi, Aarav","9 ""A"""\n', 10)).toEqual([
      ['Name', 'Batch'],
      ['Joshi, Aarav', '9 "A"'],
    ]);
    expect(readCsv('Name;Batch\nRiya;9 Morning', 10)).toEqual([
      ['Name', 'Batch'],
      ['Riya', '9 Morning'],
    ]);
    expect(() => readCsv('a\nb\nc\n', 2)).toThrow(SheetError);
  });
});

const BATCHES: BatchRef[] = [
  { id: 'b9', name: '9 Morning', branchId: 'br1', className: 'Class 9' },
  { id: 'b10', name: '10 Evening', branchId: 'br1', className: 'Class 10' },
  { id: 'x1', name: 'Twin', branchId: 'br1', className: 'Class 8' },
  { id: 'x2', name: 'Twin', branchId: 'br2', className: 'Class 7' },
];

const HEAD = ['Name', 'Class', 'Batch', 'Roll no.', 'Parent name', 'Parent phone', 'Fees due'];

describe('row checks', () => {
  it('maps headings in any wording', () => {
    expect(mapHeadings(HEAD)).toEqual({
      name: 0,
      class: 1,
      batch: 2,
      roll: 3,
      parentName: 4,
      parentPhone: 5,
      fees: 6,
    });
  });

  it('reads rupees as paise', () => {
    expect(parseRupees('₹1,500')).toBe(150000);
    expect(parseRupees('99.5')).toBe(9950);
    expect(parseRupees('')).toBeNull();
    expect(parseRupees('abc')).toBeNaN();
  });

  it('finds every kind of problem and passes good rows', () => {
    const rows = checkRows(
      [
        HEAD,
        ['Aarav Joshi', 'Class 9', '9 morning', 'AJ-1', '', '+91 98765 43210', '1500'],
        ['', 'Class 9', '9 Morning', '', '', '', ''],
        ['Diya', 'Class 9', '9 Morn', 'D-2', '', '9876543210', 'x'],
        ['Kabir', 'Class 10', '9 Morning', 'aj-1', '', '12', ''],
        ['Meera', '', 'Twin', 'taken1', '', '9876543210', ''],
        ['Isha', 'Class 7', 'Twin', 'is', '', '9876543210', ''],
        ['', '', '', '', '', '', ''],
      ],
      BATCHES,
      new Set(['taken1']),
    );
    expect(rows).toHaveLength(6);
    expect(rows[0]).toMatchObject({
      row: 2,
      batchId: 'b9',
      branchId: 'br1',
      username: 'AJ-1',
      feesDuePaise: 150000,
      problems: [],
    });
    expect(rows[1]!.problems.map((p) => p.code)).toEqual(['name_missing', 'parent_phone_missing']);
    expect(rows[2]!.problems.map((p) => p.code)).toEqual(['batch_not_found', 'fees_invalid']);
    expect(rows[3]!.problems).toEqual([
      { code: 'parent_phone_invalid' },
      { code: 'class_mismatch' },
      { code: 'roll_repeated', otherRow: 2 },
    ]);
    expect(rows[4]!.problems.map((p) => p.code)).toEqual(['batch_ambiguous', 'roll_taken']);
    // The class picks the right one of two batches with the same name.
    expect(rows[5]).toMatchObject({ batchId: 'x2', problems: [{ code: 'roll_invalid' }] });
  });

  it('makes usernames from names, skipping taken and repeated ones', () => {
    const sheet = [
      HEAD,
      ['Riya Shah', 'Class 9', '9 Morning', '', '', '9876543210', ''],
      ['Riya Shah', 'Class 9', '9 Morning', '', '', '9876543211', ''],
    ];
    const rows = checkRows(sheet, BATCHES, new Set(['riya.shah']));
    expect(rows.map((r) => r.username)).toEqual(['riya.shah2', 'riya.shah3']);
    expect(rows.every((r) => r.problems.length === 0)).toBe(true);
    expect(usernameCandidates(sheet, mapHeadings(HEAD))).toContain('riya.shah6');
  });

  it('makes names and parent names that the login accepts', () => {
    expect(usernameFromName('Ö')).toBe('stu');
    expect(usernameFromName('Aarav Kumar Joshi')).toBe('aarav.kumar');
    expect(parentNameFor({ parentName: '', name: 'Aarav Joshi' })).toBe('Parent of Aarav');
    expect(parentNameFor({ parentName: 'Sunita Joshi', name: 'Aarav' })).toBe('Sunita Joshi');
  });
});
