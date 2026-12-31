// What Plan and billing says about the plan, worked out once for the
// phone and wide layouts.
import type { TFunction } from 'i18next';

import type { Billing, CentreState } from '@/services/billingApi';

import { formatMomentDate, priceText } from './parts';

export interface BillingSummary {
  planName: string;
  state: CentreState;
  stateLabel: string;
  onTrial: boolean;
  price: string;
  /** " per student a month" / " per student a year" after the price; empty on the trial. */
  per: string;
  perWide: string;
  /** "₹2,400 a month for your 60 students" (price per student); empty on the trial. */
  totalLine: string;
  /** "Next payment 19 Jan 2027 · UPI autopay" (phone). */
  nextLine: string;
  /** "Billed monthly · next payment on 19 Jan 2027 by UPI autopay" (wide). */
  billedLine: string;
  /** Yearly offer: on a paid monthly plan only. */
  canSwitchYearly: boolean;
  /** Null when no yearly saving can be named. */
  savePct: string | null;
  /** Usable until (cancelled), or null. */
  endsOn: string | null;
  /** Cancel is offered: a running paid plan with a subscription. */
  canCancel: boolean;
  periodEnd: string | null;
  dataDays: number;
}

export function billingSummary(billing: Billing, t: TFunction): BillingSummary {
  const onTrial = billing.plan.is_internal;
  const yearly = billing.cycle === 'yearly';
  const periodEnd = billing.current_period_end
    ? formatMomentDate(billing.current_period_end)
    : null;
  const method = billing.payment_method;
  const placeholder = t('billing.yourPrice');
  const price = onTrial
    ? ''
    : billing.plan.is_custom
      ? t('billing.customPlan')
      : priceText(
          yearly ? billing.plan.yearly_price_paise : billing.plan.monthly_price_paise,
          placeholder,
        );
  const trialEnd = billing.trial_ends_at ? formatMomentDate(billing.trial_ends_at) : '';

  const stateLabel = (() => {
    switch (billing.state) {
      case 'active':
        return t('billing.stateActive');
      case 'trial':
        return t('billing.stateTrial');
      case 'past_due':
        return t('billing.statePastDue');
      case 'cancelled':
        return t('billing.stateCancelled', {
          date: billing.cancel_at ? formatMomentDate(billing.cancel_at) : '',
        });
      default:
        return t('billing.statePaused');
    }
  })();

  const nextLine = onTrial
    ? t('billing.trialLine', { date: trialEnd })
    : periodEnd
      ? method
        ? t('billing.nextPayment', { date: periodEnd, method })
        : t('billing.nextPaymentNoMethod', { date: periodEnd })
      : '';
  const cycleWord = yearly ? t('billing.yearly') : t('billing.monthly');
  const billedLine = onTrial
    ? t('billing.trialLine', { date: trialEnd })
    : periodEnd
      ? method
        ? t('billing.billedLine', { cycle: cycleWord, date: periodEnd, method })
        : t('billing.billedLineNoMethod', { cycle: cycleWord, date: periodEnd })
      : '';

  return {
    planName: billing.plan.name,
    state: billing.state,
    stateLabel,
    onTrial,
    price,
    per: onTrial || billing.plan.is_custom ? '' : yearly ? t('billing.aYear') : t('billing.aMonth'),
    perWide:
      onTrial || billing.plan.is_custom
        ? ''
        : yearly
          ? t('billing.aYearGst')
          : t('billing.aMonthGst'),
    totalLine:
      onTrial || billing.plan.is_custom || billing.billed_students === undefined
        ? ''
        : t(yearly ? 'billing.totalYear' : 'billing.totalMonth', {
            amount: priceText(billing.next_amount_paise ?? null, placeholder),
            count: billing.billed_students,
          }),
    nextLine,
    billedLine,
    canSwitchYearly:
      !onTrial &&
      !billing.plan.is_custom &&
      !yearly &&
      ['active', 'past_due'].includes(billing.state),
    savePct: billing.yearly_saving_pct === null ? null : String(billing.yearly_saving_pct),
    endsOn: billing.cancel_at ? formatMomentDate(billing.cancel_at) : null,
    canCancel: billing.has_subscription && ['active', 'past_due'].includes(billing.state),
    periodEnd,
    dataDays: billing.paused_data_days ?? 60,
  };
}
