// What the Reports screen shows for each report: its columns (the same
// as the export's, supabase/functions/_shared/reportExport.ts), how a cell
// reads, and the summary figures above the table. Pure code.
import { formatDate } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import type { ReportName, ReportRow, ReportRows } from '@/services/reportsApi';

type Kind = 'text' | 'date' | 'rupees' | 'number' | 'percent';

export type ColumnKey =
  | 'paid_on'
  | 'branch_name'
  | 'receipt_number'
  | 'entry'
  | 'full_name'
  | 'admission_no'
  | 'batch_name'
  | 'mode'
  | 'reference'
  | 'amount_paise'
  | 'received_by'
  | 'parent_phone'
  | 'total_paise'
  | 'paid_paise'
  | 'due_now_paise'
  | 'outstanding_paise'
  | 'overdue_days'
  | 'carried_paise'
  | 'on_leave'
  | 'lectures'
  | 'present'
  | 'late'
  | 'absent'
  | 'percent'
  | 'exam_name'
  | 'starts_on'
  | 'subject_name'
  | 'max_marks'
  | 'appeared'
  | 'average_percent'
  | 'highest_percent'
  | 'lowest_percent'
  | 'pass_percent'
  | 'teacher_name'
  | 'marked_percent'
  | 'on_time_percent'
  | 'papers'
  | 'assignments'
  | 'completion_percent';

export interface ReportColumn {
  key: ColumnKey;
  kind: Kind;
  /** Width in the on-screen table (points). */
  width: number;
}

const c = (key: ColumnKey, kind: Kind, width = 120): ReportColumn => ({ key, kind, width });

export const COLUMNS: Record<ReportName, ReportColumn[]> = {
  fee_collection: [
    c('paid_on', 'date', 110),
    c('entry', 'text', 100),
    c('branch_name', 'text'),
    c('receipt_number', 'text', 170),
    c('full_name', 'text', 170),
    c('admission_no', 'text', 110),
    c('batch_name', 'text', 150),
    c('mode', 'text', 80),
    c('reference', 'text'),
    c('amount_paise', 'rupees', 110),
    c('received_by', 'text', 150),
  ],
  dues: [
    c('branch_name', 'text'),
    c('full_name', 'text', 170),
    c('admission_no', 'text', 110),
    c('batch_name', 'text', 150),
    c('parent_phone', 'text', 130),
    c('total_paise', 'rupees', 110),
    c('paid_paise', 'rupees', 110),
    c('due_now_paise', 'rupees', 110),
    c('outstanding_paise', 'rupees', 110),
    c('overdue_days', 'number', 100),
    c('carried_paise', 'rupees', 120),
  ],
  attendance: [
    c('branch_name', 'text'),
    c('batch_name', 'text', 150),
    c('full_name', 'text', 170),
    c('admission_no', 'text', 110),
    c('lectures', 'number', 90),
    c('present', 'number', 90),
    c('late', 'number', 70),
    c('absent', 'number', 80),
    c('percent', 'percent', 100),
    c('on_leave', 'number', 90),
  ],
  class_performance: [
    c('branch_name', 'text'),
    c('batch_name', 'text', 150),
    c('exam_name', 'text', 150),
    c('starts_on', 'date', 110),
    c('subject_name', 'text', 140),
    c('max_marks', 'number', 80),
    c('appeared', 'number', 70),
    c('absent', 'number', 80),
    c('average_percent', 'percent', 100),
    c('highest_percent', 'percent', 100),
    c('lowest_percent', 'percent', 100),
    c('pass_percent', 'percent', 90),
  ],
  teacher_performance: [
    c('branch_name', 'text'),
    c('teacher_name', 'text', 180),
    c('lectures', 'number', 90),
    c('marked_percent', 'percent', 150),
    c('on_time_percent', 'percent', 150),
    c('papers', 'number', 110),
    c('average_percent', 'percent', 100),
    c('pass_percent', 'percent', 90),
    c('assignments', 'number', 110),
    c('completion_percent', 'percent', 110),
  ],
};

/** The columns to show: the branch column only across all branches. */
export function visibleColumns(report: ReportName, allBranches: boolean): ReportColumn[] {
  return COLUMNS[report].filter((col) => allBranches || col.key !== 'branch_name');
}

export function cellText(col: ReportColumn, value: unknown): string {
  if (value === null || value === undefined || value === '') return '–';
  switch (col.kind) {
    case 'date':
      return formatDate(String(value));
    case 'rupees':
      return signedRupees(Number(value));
    case 'percent':
      return `${Number(value).toFixed(1)}%`;
    case 'number':
      return String(Number(value));
    default:
      return String(value);
  }
}

/** "-₹2,500" rather than "₹-2,500" for reversals. */
export function signedRupees(paise: number): string {
  return paise < 0 ? `-${formatRupees(-paise)}` : formatRupees(paise);
}

export const isNumeric = (col: ReportColumn) => col.kind !== 'text' && col.kind !== 'date';

const MODES = ['cash', 'upi', 'bank', 'cheque'] as const;

export type FigureKey =
  | 'collected'
  | 'payments'
  | 'reversals'
  | 'refunds'
  | `mode_${(typeof MODES)[number]}`
  | 'students'
  | 'dueNow'
  | 'balance'
  | 'overdueStudents'
  | 'carried'
  | 'attended'
  | 'below75'
  | 'papers'
  | 'average'
  | 'passRate'
  | 'teachers'
  | 'markedOnTime'
  | 'completion';

export interface Figure {
  /** i18n key under reports.figures. */
  key: FigureKey;
  value: string;
}

const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);
const pct = (part: number, whole: number) =>
  whole > 0 ? `${((100 * part) / whole).toFixed(1)}%` : '–';

/** The few numbers above the table. */
export function summarise<R extends ReportName>(report: R, rows: ReportRows[R]): Figure[] {
  switch (report) {
    case 'fee_collection': {
      const list = rows as ReportRows['fee_collection'];
      const figures: Figure[] = [
        { key: 'collected', value: signedRupees(sum(list.map((r) => Number(r.amount_paise)))) },
        { key: 'payments', value: String(list.filter((r) => r.entry === 'Payment').length) },
      ];
      const reversals = list.filter((r) => r.entry === 'Cancelled').length;
      if (reversals > 0) figures.push({ key: 'reversals', value: String(reversals) });
      // Collected is net of cancellations and refunds (as on the dashboard).
      const refunds = list.filter((r) => r.entry === 'Refund');
      if (refunds.length > 0) {
        const refunded = -sum(refunds.map((r) => Number(r.amount_paise)));
        figures.push({ key: 'refunds', value: formatRupees(refunded) });
      }
      for (const mode of MODES) {
        const total = sum(list.filter((r) => r.mode === mode).map((r) => Number(r.amount_paise)));
        if (total !== 0) figures.push({ key: `mode_${mode}` as const, value: formatRupees(total) });
      }
      return figures;
    }
    case 'dues': {
      const list = rows as ReportRows['dues'];
      const carried = sum(list.map((r) => Number(r.carried_paise ?? 0)));
      return [
        {
          key: 'students',
          value: String(list.filter((r) => Number(r.outstanding_paise) > 0).length),
        },
        { key: 'dueNow', value: formatRupees(sum(list.map((r) => Number(r.due_now_paise)))) },
        { key: 'balance', value: formatRupees(sum(list.map((r) => Number(r.outstanding_paise)))) },
        {
          key: 'overdueStudents',
          value: String(list.filter((r) => (r.overdue_days ?? 0) > 0).length),
        },
        ...(carried > 0 ? [{ key: 'carried' as const, value: formatRupees(carried) }] : []),
      ];
    }
    case 'attendance': {
      const list = rows as ReportRows['attendance'];
      const lectures = sum(list.map((r) => r.lectures));
      const attended = sum(list.map((r) => r.present + r.late));
      return [
        { key: 'students', value: String(list.length) },
        { key: 'attended', value: pct(attended, lectures) },
        {
          key: 'below75',
          value: String(list.filter((r) => r.percent !== null && Number(r.percent) < 75).length),
        },
      ];
    }
    case 'teacher_performance': {
      const list = rows as ReportRows['teacher_performance'];
      const lectures = sum(list.map((r) => r.lectures));
      const onTime = sum(list.map((r) => (Number(r.on_time_percent ?? 0) * r.lectures) / 100));
      const homework = list.filter((r) => r.completion_percent !== null);
      return [
        { key: 'teachers', value: String(list.length) },
        { key: 'markedOnTime', value: pct(onTime, lectures) },
        {
          key: 'completion',
          value:
            homework.length > 0
              ? `${(sum(homework.map((r) => Number(r.completion_percent))) / homework.length).toFixed(1)}%`
              : '–',
        },
      ];
    }
    default: {
      const list = rows as ReportRows['class_performance'];
      const sat = sum(list.map((r) => r.appeared));
      const weighted = (key: 'average_percent' | 'pass_percent') =>
        sat > 0
          ? `${(sum(list.map((r) => Number(r[key] ?? 0) * r.appeared)) / sat).toFixed(1)}%`
          : '–';
      return [
        { key: 'papers', value: String(list.length) },
        { key: 'average', value: weighted('average_percent') },
        { key: 'passRate', value: weighted('pass_percent') },
      ];
    }
  }
}

export type { ReportRow };
