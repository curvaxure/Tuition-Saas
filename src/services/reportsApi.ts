// Reports (Unit 36): the four read-only reports and their Excel or PDF
// export (context/specs/36-reports.md). Rights are checked in SQL (Reports
// switch, plus Fees for the money reports); the export function calls the
// same SQL as the user. Every error leaves this file as an AppError.
import { toAppError } from '@/lib/errors';
import type { Database } from '@/types/database.types';

import { invokeFunction } from './functions';
import { supabase } from './supabaseClient';

export const REPORTS = [
  'fee_collection',
  'dues',
  'attendance',
  'class_performance',
  'teacher_performance',
] as const;
export type ReportName = (typeof REPORTS)[number];

/** Reports for a period (the others are for an academic year). */
export const PERIOD_REPORTS: readonly ReportName[] = [
  'fee_collection',
  'attendance',
  'teacher_performance',
];
/** Reports that also need the Fees switch. */
export const MONEY_REPORTS: readonly ReportName[] = ['fee_collection', 'dues'];

type Fns = Database['public']['Functions'];
export interface ReportRows {
  fee_collection: Fns['report_fee_collection']['Returns'];
  dues: Fns['report_dues']['Returns'];
  attendance: Fns['report_attendance']['Returns'];
  class_performance: Fns['report_class_performance']['Returns'];
  teacher_performance: Fns['report_teacher_performance']['Returns'];
}
export type ReportRow = ReportRows[ReportName][number];

export interface ReportParams {
  /** Null: every branch (SuperAdmin only). */
  branchId: string | null;
  /** "YYYY-MM-DD", for the period reports. */
  from: string;
  to: string;
  /** Null: the current year, for the year reports. */
  yearId: string | null;
}

// PostgREST returns at most 1000 rows a call; the screen reads up to this
// many and points to the export for the rest.
const PAGE = 1000;
export const SCREEN_ROWS = 5000;

function argsFor(report: ReportName, params: ReportParams) {
  return PERIOD_REPORTS.includes(report)
    ? { p_branch: params.branchId, p_from: params.from, p_to: params.to }
    : { p_branch: params.branchId, p_year: params.yearId };
}

export async function fetchReport<R extends ReportName>(
  report: R,
  params: ReportParams,
): Promise<ReportRows[R]> {
  const rows: ReportRow[] = [];
  for (;;) {
    // The generated types cannot follow a function name chosen at run time.
    const { data, error } = await supabase
      .rpc(`report_${report}` as 'report_dues', argsFor(report, params) as never)
      .range(rows.length, rows.length + PAGE - 1);
    if (error) throw toAppError(error);
    const got = (data ?? []) as ReportRow[];
    rows.push(...got);
    if (got.length < PAGE || rows.length >= SCREEN_ROWS) break;
  }
  return rows as ReportRows[R];
}

export interface ExportResult {
  url: string;
  name: string;
  rows: number;
}

export async function exportReport(input: {
  report: ReportName;
  params: ReportParams;
  format: 'xlsx' | 'pdf';
  orgName: string;
  subtitle: string;
}): Promise<ExportResult> {
  const { params } = input;
  const period = PERIOD_REPORTS.includes(input.report);
  return invokeFunction<ExportResult>('export-report', {
    report: input.report,
    branch_id: params.branchId,
    ...(period ? { from: params.from, to: params.to } : {}),
    ...(!period && params.yearId ? { year_id: params.yearId } : {}),
    format: input.format,
    org_name: input.orgName,
    subtitle: input.subtitle.slice(0, 200),
  });
}
