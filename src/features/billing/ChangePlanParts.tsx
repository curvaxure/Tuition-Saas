// Pieces of Change plan (canvas boards Billing-Plans and W-Billing-Plans):
// the monthly/yearly switch and a plan card.
import { CircleAlert, Info } from 'lucide-react-native';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { Cycle, Plan } from '@/services/billingApi';

import { priceText } from './parts';

/** Canvas .seg: two segments on the subtle track. */
export function PeriodSwitch({
  value,
  onChange,
  savePct,
}: {
  value: Cycle;
  onChange: (value: Cycle) => void;
  /** Null when the plans have no yearly saving to name. */
  savePct: string | null;
}) {
  const { t } = useTranslation();
  const options: { value: Cycle; label: string }[] = [
    { value: 'monthly', label: t('billing.plans.monthly') },
    {
      value: 'yearly',
      label:
        savePct === null
          ? t('billing.plans.yearlyPlain')
          : t('billing.plans.yearly', { pct: savePct }),
    },
  ];
  return (
    <View
      role="group"
      aria-label={t('billing.plans.period')}
      className="flex-row gap-1 rounded-xl bg-subtle p-1"
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            aria-pressed={on}
            onPress={() => onChange(option.value)}
            className={cn(
              'h-10 flex-1 items-center justify-center rounded-lg px-1.5',
              on && 'bg-surface shadow-sm',
            )}
          >
            <Text
              tone={on ? 'primary' : 'muted'}
              numberOfLines={1}
              className="font-semibold text-label"
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function limitsLine(
  plan: Pick<Plan, 'student_limit' | 'branch_limit' | 'is_custom'>,
  t: TFunction,
) {
  if (plan.is_custom && plan.student_limit === null) return t('billing.plans.customLimits');
  const students = plan.student_limit === null ? null : plan.student_limit.toLocaleString('en-IN');
  const branches =
    plan.branch_limit === null
      ? t('billing.plans.unlimitedBranches')
      : plan.branch_limit === 1
        ? t('billing.plans.oneBranch')
        : t('billing.plans.nBranches', { count: plan.branch_limit });
  return students === null
    ? `${t('billing.plans.anyStudents')} · ${branches}`
    : t('billing.plans.limitsLine', { students, branches });
}

/** True when the centre has more students or branches than the plan allows. */
export function tooSmall(plan: Plan, students: number, branches: number): boolean {
  return (
    (plan.student_limit !== null && students > plan.student_limit) ||
    (plan.branch_limit !== null && branches > plan.branch_limit)
  );
}

export function PlanCard({
  plan,
  cycle,
  current,
  picked,
  small,
  onPress,
}: {
  plan: Plan;
  cycle: Cycle;
  current: boolean;
  picked: boolean;
  small: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const price = plan.is_custom
    ? t('billing.plans.talkToUs')
    : priceText(
        cycle === 'yearly' ? plan.yearly_price_paise : plan.monthly_price_paise,
        t('billing.yourPrice'),
      );
  const per = plan.is_custom
    ? t('billing.plans.customPrice')
    : cycle === 'yearly'
      ? t('billing.plans.aYear')
      : t('billing.plans.aMonth');
  return (
    <Pressable
      accessibilityRole="button"
      aria-pressed={picked}
      accessibilityLabel={`${plan.name}, ${price} ${per}`}
      onPress={onPress}
      style={{ borderWidth: picked ? 2 : 1 }}
      className={cn(
        'gap-2 rounded-card bg-surface p-4 hover:bg-subtle',
        picked ? 'border-ink' : 'border-default',
      )}
    >
      <View className="flex-row items-center justify-between gap-2">
        <Text className="font-bold text-card-title">{plan.name}</Text>
        {current ? (
          <View className="flex-row items-center gap-1.5">
            <Icon icon={Info} size={16} tone="info" />
            <Text tone="info" className="font-semibold text-small">
              {t('billing.plans.yourPlan')}
            </Text>
          </View>
        ) : null}
      </View>
      <Text variant="small" tone="muted">
        {plan.audience}
      </Text>
      <View className="flex-row items-baseline gap-1.5">
        <Text className="font-bold text-title">{price}</Text>
        <Text variant="small" tone="muted">
          {per}
        </Text>
      </View>
      <Text variant="small" tone="secondary">
        {limitsLine(plan, t)}
      </Text>
      {small ? (
        <View className="flex-row items-center gap-1.5">
          <Icon icon={CircleAlert} size={16} tone="warning" />
          <Text tone="warning" className="font-semibold text-small">
            {t('billing.plans.tooSmall')}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
