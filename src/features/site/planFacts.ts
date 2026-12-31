// What the pricing page shows for a plan: the billing module's plan row
// (public_plans(), unit M2) where there is one, the page's own placeholder
// copy where not, field by field.
import type { TFunction } from 'i18next';

import { formatRupees } from '@/lib/money';
import type { PublicPlan } from '@/services/siteApi';

import type { CompareCell, CompareRowKey, Plan } from './plans';

export interface PlanFacts {
  name: string;
  audience: string;
  custom: boolean;
  /** Price text for the period; the placeholder when not set. */
  price: string;
  limit: string;
  limitNote: string;
}

const count = (n: number) => n.toLocaleString('en-IN');

function branchesText(t: TFunction, n: number | null): string {
  if (n === null) return t('site.pricing.live.unlimitedBranches');
  return n === 1
    ? t('site.pricing.live.oneBranch')
    : t('site.pricing.live.upToBranches', { count: n, n: count(n) });
}

function staffText(t: TFunction, n: number | null): string {
  if (n === null) return t('site.pricing.live.unlimitedStaff');
  return t('site.pricing.live.staffLogins', { count: n, n: count(n) });
}

export function planFacts(
  t: TFunction,
  plan: Plan,
  row: PublicPlan | undefined,
  yearly: boolean,
): PlanFacts {
  const copy = (key: 'name' | 'for' | 'limit' | 'limitNote') =>
    t(`site.pricing.plans.${plan.key}.${key}`);
  const custom = row?.is_custom ?? plan.custom;
  const pricePaise = row ? (yearly ? row.yearly_price_paise : row.monthly_price_paise) : null;
  const useLimits = row !== undefined && !custom;
  return {
    name: row?.name.trim() || copy('name'),
    audience: row?.audience.trim() || copy('for'),
    custom,
    price: pricePaise !== null ? formatRupees(pricePaise) : t('site.pricing.price'),
    limit:
      useLimits && row.student_limit !== null
        ? t('site.pricing.live.upToStudents', { n: count(row.student_limit) })
        : copy('limit'),
    limitNote: useLimits
      ? `${branchesText(t, row.branch_limit)} · ${staffText(t, row.staff_limit)}`
      : copy('limitNote'),
  };
}

/** A compare-table cell for the limit rows, from the plan row; the placeholder cell otherwise. */
export function compareCell(
  rowKey: CompareRowKey,
  fallback: CompareCell,
  plan: Plan,
  row: PublicPlan | undefined,
): CompareCell {
  if (!row) return fallback;
  const value =
    rowKey === 'students'
      ? row.student_limit
      : rowKey === 'branches'
        ? row.branch_limit
        : rowKey === 'staff'
          ? row.staff_limit
          : rowKey === 'storage'
            ? row.storage_gb
            : undefined;
  if (value === undefined) return fallback;
  if (value === null) {
    return { kind: 'word', key: (row.is_custom ?? plan.custom) ? 'custom' : 'unlimited' };
  }
  return { kind: 'text', value: rowKey === 'storage' ? `${count(value)} GB` : count(value) };
}

/**
 * Percent saved by paying yearly, worked out from the first listed plan with
 * both prices (12 months against one year); null while a price is missing
 * or yearly saves nothing, and the page then names no saving.
 */
export function yearlySavingPct(rows: readonly (PublicPlan | undefined)[]): number | null {
  const priced = rows.find(
    (row) =>
      row !== undefined &&
      !row.is_custom &&
      row.monthly_price_paise !== null &&
      row.monthly_price_paise > 0 &&
      row.yearly_price_paise !== null,
  );
  if (!priced?.monthly_price_paise || priced.yearly_price_paise === null) return null;
  const pct = Math.round((1 - priced.yearly_price_paise / (12 * priced.monthly_price_paise)) * 100);
  return pct > 0 ? pct : null;
}
