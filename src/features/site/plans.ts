// Plans shown on the website (canvas W-Site-Pricing). Keys match the plan
// codes of public_plans() (unit M2), which gives names, prices and limits
// when it is in the database (see planFacts.ts); this copy is the
// placeholder until then, and the source of the ticks and feature rows.
export type PlanKey = 'starter' | 'growth' | 'pro' | 'enterprise';

export type TickKey =
  | 'attendance'
  | 'fees'
  | 'content'
  | 'chat'
  | 'brand'
  | 'allSolo'
  | 'pay'
  | 'exams'
  | 'enquiries'
  | 'reports'
  | 'allInstitute'
  | 'domain'
  | 'roles'
  | 'audit'
  | 'priority'
  | 'allPro'
  | 'branchLimits'
  | 'moving'
  | 'training'
  | 'manager';

export interface Plan {
  key: PlanKey;
  /** "Most popular" badge and the ink border. */
  popular: boolean;
  /** No price: "Talk to us" and a sales button. */
  custom: boolean;
  ticks: TickKey[];
}

export const PLANS: Plan[] = [
  {
    key: 'starter',
    popular: false,
    custom: false,
    ticks: ['attendance', 'fees', 'content', 'chat', 'brand'],
  },
  {
    key: 'growth',
    popular: true,
    custom: false,
    ticks: ['allSolo', 'pay', 'exams', 'enquiries', 'reports'],
  },
  {
    key: 'pro',
    popular: false,
    custom: false,
    ticks: ['allInstitute', 'domain', 'roles', 'audit', 'priority'],
  },
  {
    key: 'enterprise',
    popular: false,
    custom: true,
    ticks: ['allPro', 'branchLimits', 'moving', 'training', 'manager'],
  },
];

/** A cell of the compare table: a word key, plain text, or included / not. */
export type CompareCell =
  | { kind: 'text'; value: string }
  | {
      kind: 'word';
      key:
        | 'unlimited'
        | 'custom'
        | 'supportChat'
        | 'supportPhone'
        | 'supportPriority'
        | 'supportManager';
    }
  | { kind: 'yes' }
  | { kind: 'no' };

const text = (value: string): CompareCell => ({ kind: 'text', value });
const word = (key: Extract<CompareCell, { kind: 'word' }>['key']): CompareCell => ({
  kind: 'word',
  key,
});
const yes: CompareCell = { kind: 'yes' };
const no: CompareCell = { kind: 'no' };

export type CompareRowKey =
  | 'students'
  | 'branches'
  | 'staff'
  | 'storage'
  | 'core'
  | 'exams'
  | 'pay'
  | 'brand'
  | 'domain'
  | 'audit'
  | 'support';

/** Rows of the compare table, in plan order (starter, growth, pro, enterprise). */
export const COMPARE: {
  key: CompareRowKey;
  cells: [CompareCell, CompareCell, CompareCell, CompareCell];
}[] = [
  { key: 'students', cells: [text('50'), text('300'), text('1,000'), word('custom')] },
  { key: 'branches', cells: [text('1'), text('3'), word('unlimited'), word('unlimited')] },
  { key: 'staff', cells: [text('2'), text('15'), word('unlimited'), word('unlimited')] },
  { key: 'storage', cells: [text('5 GB'), text('50 GB'), text('200 GB'), word('custom')] },
  { key: 'core', cells: [yes, yes, yes, yes] },
  { key: 'exams', cells: [no, yes, yes, yes] },
  { key: 'pay', cells: [no, yes, yes, yes] },
  { key: 'brand', cells: [yes, yes, yes, yes] },
  { key: 'domain', cells: [no, no, yes, yes] },
  { key: 'audit', cells: [no, no, yes, yes] },
  {
    key: 'support',
    cells: [
      word('supportChat'),
      word('supportPhone'),
      word('supportPriority'),
      word('supportManager'),
    ],
  },
];
