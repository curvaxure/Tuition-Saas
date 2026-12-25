// Change plan (canvas boards Billing-Plans and W-Billing-Plans).
import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { IconButton, Text } from '@/components/ui';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { Cycle } from '@/services/billingApi';
import { useHasShellHeader, useShellHeader } from '@/features/shell/shellHeader';

import { ChangePlanCard } from './ChangePlanCard';
import { PeriodSwitch, PlanCard, tooSmall } from './ChangePlanParts';
import { useBilling, usePlans, useQuote } from './queries';

export function ChangePlanScreen({ base = '/staff/billing' }: { base?: string }) {
  const { t } = useTranslation();
  const breakpoint = useBreakpoint();
  const billing = useBilling();
  const plans = usePlans();
  const [cycle, setCycle] = useState<Cycle | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  const current = billing.data?.plan.code ?? null;
  const list = plans.data ?? [];
  // Start on the next plan up (the canvas opens on Pro for an Institute owner).
  const currentSort = list.find((plan) => plan.code === current)?.sort ?? 0;
  const fallback =
    list.find((plan) => plan.sort > currentSort && !plan.is_custom)?.code ?? list[0]?.code ?? null;
  const pick = picked ?? fallback;
  const period: Cycle = cycle ?? billing.data?.cycle ?? 'monthly';
  const quote = useQuote(pick, period);
  // Inside the role shell the top bar carries back, "Change plan" and the
  // usage line (canvas Billing .top); on the paused pages it is drawn here.
  const hosted = useHasShellHeader();
  const usageLine = billing.data
    ? t(breakpoint === 'phone' ? 'billing.plans.today' : 'billing.plans.todayLong', {
        students: billing.data.usage.students,
        branches: billing.data.usage.branches,
      })
    : undefined;
  useShellHeader(
    hosted
      ? { title: t('billing.plans.title'), subtitle: usageLine, back: base, hideTabs: true }
      : null,
  );

  if (!billing.data || !plans.data) {
    return (
      <View className="p-4">
        <QueryView
          pending={billing.isPending || plans.isPending}
          error={billing.isError || plans.isError}
          onRetry={() => {
            void billing.refetch();
            void plans.refetch();
          }}
        >
          {null}
        </QueryView>
      </View>
    );
  }

  const { usage } = billing.data;
  const savePct =
    billing.data.yearly_saving_pct === null
      ? t('billing.savePctUnknown')
      : String(billing.data.yearly_saving_pct);
  const back = () => (router.canGoBack() ? router.back() : router.replace(base as never));
  const phone = breakpoint === 'phone';
  const desktop = breakpoint === 'desktop';

  const cards = list.map((plan) => (
    <View key={plan.code} className={phone ? undefined : 'min-w-48 flex-1 basis-pair'}>
      <PlanCard
        plan={plan}
        cycle={period}
        current={plan.code === current}
        picked={plan.code === pick}
        small={tooSmall(plan, usage.students, usage.branches)}
        onPress={() => setPicked(plan.code)}
      />
    </View>
  ));
  const card = quote.data ? (
    <ChangePlanCard quote={quote.data} billing={billing.data} cycle={period} base={base} />
  ) : (
    <QueryView pending={quote.isPending} error={quote.isError} onRetry={() => void quote.refetch()}>
      {null}
    </QueryView>
  );

  if (phone) {
    return (
      <ScrollView contentContainerClassName="gap-3 px-4 pb-7 pt-2">
        {hosted ? null : (
          <View className="flex-row items-center gap-2.5">
            <IconButton
              icon={ArrowLeft}
              accessibilityLabel={t('billing.plans.backToBilling')}
              onPress={back}
            />
            <View className="min-w-0 flex-1">
              <Text className="font-bold text-title">{t('billing.plans.title')}</Text>
              <Text variant="small" tone="muted" className="font-medium">
                {t('billing.plans.today', { students: usage.students, branches: usage.branches })}
              </Text>
            </View>
          </View>
        )}
        <PeriodSwitch value={period} onChange={setCycle} savePct={savePct} />
        {cards}
        {card}
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerClassName="w-full max-w-content self-center gap-5 px-8 pb-10 pt-6">
      <View className="flex-row flex-wrap items-center gap-2.5">
        {hosted ? (
          <View className="flex-1" />
        ) : (
          <>
            <IconButton
              icon={ArrowLeft}
              accessibilityLabel={t('billing.plans.backToBilling')}
              onPress={back}
            />
            <View className="min-w-0 flex-1">
              <Text className="font-bold text-page-title">{t('billing.plans.title')}</Text>
              <Text variant="small" tone="muted">
                {t('billing.plans.todayLong', {
                  students: usage.students,
                  branches: usage.branches,
                })}
              </Text>
            </View>
          </>
        )}
        <View className="w-72">
          <PeriodSwitch value={period} onChange={setCycle} savePct={savePct} />
        </View>
      </View>
      <View className={desktop ? 'flex-row items-start gap-5' : 'gap-5'}>
        <View className={desktop ? 'flex-1 flex-row flex-wrap gap-4' : 'flex-row flex-wrap gap-4'}>
          {cards}
        </View>
        <View className={desktop ? 'w-console-side' : undefined}>{card}</View>
      </View>
    </ScrollView>
  );
}
