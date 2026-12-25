// Plan states everyone in a centre can meet (canvas boards X-PlanStates and
// W-PlanStates): the trial reminder (Centre head only), a locked feature,
// a limit reached, and the paused account.
import { router } from 'expo-router';
import { Check, CircleAlert, Lock, Pause, Users } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, View } from 'react-native';

import { Button, Icon, Text } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { getClientConfig } from '@/lib/clientConfig';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { PlanFeature } from '@/services/billingApi';

import { daysUntil, formatMomentDate, IconTile, Tile } from './parts';
import { useCentreState, useMyPlan, usePlanFeature } from './queries';

const talkToUs = () => void Linking.openURL(`https://${getClientConfig().appDomain}`);

function useIsCentreHead(): boolean {
  const { state } = useSession();
  return state.status === 'signedIn' && state.user.profile.role === 'super_admin';
}

/** Dashboard banner in the last 7 days of the trial; Centre head only. */
export function TrialBanner({ centreHead }: { centreHead: boolean }) {
  return centreHead ? <TrialBannerBody /> : null;
}

function TrialBannerBody() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const plan = useMyPlan();
  const ends = plan.data?.trial_ends_at;
  if (plan.data?.state !== 'trial' || !ends) return null;
  const days = daysUntil(ends);
  if (days > 7) return null;
  const date = formatMomentDate(ends);
  const title =
    days === 0
      ? t('billing.states.trialTitleToday')
      : wide
        ? t('billing.states.trialTitleWide', { count: days, date })
        : t('billing.states.trialTitle', { count: days });
  const pick = () => router.push('/staff/billing/plans');
  if (wide) {
    return (
      <Tile tone="yellow" gap={3.5} className="flex-row items-center p-4">
        <Icon icon={CircleAlert} size={20} tone="onAccent" />
        <View className="flex-1">
          <Text tone="onAccent" className="font-bold">
            {title}
          </Text>
          <Text variant="small" tone="secondary">
            {t('billing.states.trialBodyWide')}
          </Text>
        </View>
        <Button label={t('billing.states.pickPlan')} variant="ink" onPress={pick} />
      </Tile>
    );
  }
  return (
    <Tile tone="soft" gap={2}>
      <View className="flex-row items-center gap-2">
        <Icon icon={CircleAlert} size={20} tone="warning" />
        <Text className="flex-1 font-bold">{title}</Text>
      </View>
      <Text variant="small" tone="secondary">
        {t('billing.states.trialBody', { date })}
      </Text>
      <View className="flex-row gap-2">
        <Button label={t('billing.states.pickPlan')} size="sm" onPress={pick} />
        <Button
          label={t('billing.states.askQuestion')}
          variant="ghost"
          size="sm"
          onPress={talkToUs}
        />
      </View>
    </Tile>
  );
}

/** The "upgrade to unlock" page for a feature the plan lacks. */
export function LockedFeature({ feature }: { feature: PlanFeature }) {
  const { t } = useTranslation();
  const head = useIsCentreHead();
  const wide = useBreakpoint() !== 'phone';
  const plan = useMyPlan();
  const unlockPlan = plan.data?.feature_plans?.[feature] ?? plan.data?.next_plan?.name ?? '';
  const key = `billing.states.features.${feature}` as const;
  const ticks = [t(`${key}.tick1`), t(`${key}.tick2`), t(`${key}.tick3`)];
  return (
    <ScrollView
      contentContainerClassName={cn(
        'w-full flex-grow items-center justify-center gap-3.5 self-center p-6',
        wide ? 'max-w-state-page' : 'max-w-form',
      )}
    >
      <IconTile icon={Lock} tone="yellow" size={72} />
      <Text accessibilityRole="header" className="text-center font-bold text-display">
        {t(`${key}.title`)}
      </Text>
      <Text tone="muted" className="text-center">
        {t('billing.states.lockedBody', {
          what: t(`${key}.body`),
          plan: unlockPlan,
          current: plan.data?.plan_name ?? '',
        })}
      </Text>
      <View className="w-full">
        <Tile gap={2}>
          {ticks.map((tick) => (
            <View key={tick} className="gap-2.5 flex-row">
              <Icon icon={Check} size={20} tone="success" />
              <Text className="flex-1">{tick}</Text>
            </View>
          ))}
        </Tile>
      </View>
      {head ? (
        <View className={cn('w-full gap-2', wide && 'flex-row justify-center')}>
          <Button
            label={t('billing.states.upgradeTo', { plan: unlockPlan })}
            fullWidth={!wide}
            onPress={() => router.push('/staff/billing/plans')}
          />
          <Button
            label={t('billing.states.comparePlans')}
            variant={wide ? 'outline' : 'ghost'}
            fullWidth={!wide}
            onPress={() => router.push('/staff/billing/plans')}
          />
        </View>
      ) : (
        <View className="items-center gap-1">
          <Text className="font-bold">{t('billing.states.askOwner')}</Text>
          <Text variant="small" tone="muted">
            {t('billing.states.askOwnerHelp')}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

/** Shows the screen only when the plan has the feature; else the lock. */
export function RequirePlanFeature({
  feature,
  children,
}: {
  feature: PlanFeature;
  children: ReactNode;
}) {
  const { enabled } = usePlanFeature(feature);
  return enabled ? <>{children}</> : <LockedFeature feature={feature} />;
}

/** "You have reached 300 students" with ways out (canvas Limit reached). */
export function LimitReached({
  what,
  limit,
  onMarkLeft,
}: {
  what: 'students' | 'branches' | 'staff';
  limit: number;
  /** Students only: the list where old students are marked as left. */
  onMarkLeft?: () => void;
}) {
  const { t } = useTranslation();
  const head = useIsCentreHead();
  const plan = useMyPlan();
  const label = t(`billing.states.what.${what}`);
  const next = plan.data?.next_plan?.name;
  return (
    <View className="gap-3">
      <Tile gap={2.5}>
        <View className="flex-row items-center gap-2">
          <IconTile icon={Users} tone="amber" />
          <Text className="flex-1 font-bold">
            {t('billing.states.limitTitle', { limit, what: label })}
          </Text>
        </View>
        <View className="h-2 overflow-hidden rounded-full bg-subtle">
          <View className="h-full w-full rounded-full bg-warning" />
        </View>
        <Text variant="small" tone="secondary">
          {t('billing.states.limitBody', { plan: plan.data?.plan_name ?? '', limit, what: label })}
        </Text>
      </Tile>
      {head && next ? (
        <Tile gap={1}>
          <Text
            accessibilityRole="link"
            onPress={() => router.push('/staff/billing/plans')}
            className="font-bold"
          >
            {t('billing.states.moveUp', { plan: next })}
          </Text>
          <Text variant="small" tone="muted">
            {t('billing.states.moveUpHelp')}
          </Text>
        </Tile>
      ) : null}
      {!head ? (
        <Text variant="small" tone="muted">
          {t('billing.states.askOwnerHelp')}
        </Text>
      ) : null}
      {what === 'students' && onMarkLeft ? (
        <Tile gap={1}>
          <Text accessibilityRole="link" onPress={onMarkLeft} className="font-bold">
            {t('billing.states.markLeft')}
          </Text>
          <Text variant="small" tone="muted">
            {t('billing.states.markLeftHelp')}
          </Text>
        </Tile>
      ) : null}
    </View>
  );
}

/** The paused gate: the Centre head can pick a plan; everyone else waits. */
export function PausedScreen() {
  const { t } = useTranslation();
  const head = useIsCentreHead();
  const { signOut } = useSession();
  const centre = useCentreState();
  const info = centre.data;
  const until = info?.data_kept_until ? formatMomentDate(info.data_kept_until) : '';
  const since = info?.paused_reason === 'cancelled' ? info.cancel_at : info?.trial_ends_at;
  const date = since ? formatMomentDate(since) : '';
  const body = (() => {
    switch (info?.paused_reason) {
      case 'cancelled':
        return t('billing.states.pausedCancelled', { date, until });
      case 'unpaid':
        return t('billing.states.pausedUnpaid', { until });
      case 'platform':
        return t('billing.states.pausedPlatform', { until });
      default:
        return t('billing.states.pausedTrial', { date, until });
    }
  })();
  return (
    <ScrollView contentContainerClassName="w-full max-w-notice flex-grow items-center justify-center gap-3.5 self-center p-6">
      <IconTile icon={Pause} size={72} />
      {head ? (
        <>
          <Text accessibilityRole="header" className="text-center font-bold text-display">
            {t('billing.states.pausedTitle')}
          </Text>
          <Text tone="muted" className="text-center">
            {body}
          </Text>
          {info?.paused_reason !== 'platform' ? (
            <Button
              label={t('billing.states.pickAndContinue')}
              fullWidth
              onPress={() => router.push('/paused/plans')}
            />
          ) : null}
          <Button
            label={t('billing.states.talkToUs')}
            variant="outline"
            fullWidth
            onPress={talkToUs}
          />
        </>
      ) : (
        <>
          <Text accessibilityRole="header" className="text-center font-bold text-display">
            {t('billing.states.unavailableTitle', { name: info?.name ?? '' })}
          </Text>
          <Text tone="muted" className="text-center">
            {t('billing.states.unavailableBody')}
          </Text>
        </>
      )}
      <Button
        label={t('billing.states.signOut')}
        variant="ghost"
        align="center"
        onPress={() => void signOut()}
      />
    </ScrollView>
  );
}

/** Shows the form unless the plan's limit is reached (adding students). */
export function RequirePlanRoom({
  what,
  onMarkLeft,
  children,
}: {
  what: 'students' | 'branches' | 'staff';
  onMarkLeft?: () => void;
  children: ReactNode;
}) {
  const plan = useMyPlan();
  const limit = plan.data?.limits[what] ?? null;
  const used = plan.data?.usage[what] ?? 0;
  if (limit === null || used < limit) return <>{children}</>;
  return (
    <ScrollView contentContainerClassName="w-full max-w-state-page self-center p-4 tablet:p-6">
      <LimitReached what={what} limit={limit} onMarkLeft={onMarkLeft} />
    </ScrollView>
  );
}
