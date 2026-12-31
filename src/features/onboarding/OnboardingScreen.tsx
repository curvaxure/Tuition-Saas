// Canvas Onboard (phone) and W-Onboard (tablet and desktop): the 8-step
// setup wizard for a new centre's Centre head (SaaS unit M1c).
import { ArrowLeft, ArrowRight, Check, GraduationCap } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { QueryView } from '@/components/editor';
import { Button, Icon, IconButton, ProgressBar, Text, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatDayShort, istDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { CentreSetup } from '@/services/onboardingApi';
import { useTheme } from '@/theme/ThemeProvider';

import {
  firstOpenStep,
  LAST,
  showsTrial,
  STEP_KEYS,
  trialDaysLeft,
  type StepKey,
} from './progress';
import { useCentreSetup } from './queries';
import { StepSaveProvider } from './stepContext';
import { AcademicsStep } from './steps/AcademicsStep';
import { BatchStep } from './steps/BatchStep';
import { BranchesStep } from './steps/BranchesStep';
import { BrandStep } from './steps/BrandStep';
import { DoneStep } from './steps/DoneStep';
import { InstituteStep } from './steps/InstituteStep';
import { StaffStep } from './steps/StaffStep';
import { StudentsStep } from './steps/StudentsStep';

function StepBody({ step, setup }: { step: StepKey; setup: CentreSetup }) {
  switch (step) {
    case 'institute':
      return <InstituteStep setup={setup} />;
    case 'brand':
      return <BrandStep setup={setup} />;
    case 'branches':
      return <BranchesStep setup={setup} />;
    case 'academics':
      return <AcademicsStep setup={setup} />;
    case 'batch':
      return <BatchStep setup={setup} />;
    case 'staff':
      return <StaffStep setup={setup} />;
    case 'students':
      return <StudentsStep setup={setup} />;
    case 'done':
      return <DoneStep setup={setup} />;
  }
}

export function OnboardingScreen() {
  const setup = useCentreSetup();
  return (
    <QueryView pending={setup.isPending} error={setup.isError} onRetry={() => void setup.refetch()}>
      {setup.data ? <Wizard setup={setup.data} /> : null}
    </QueryView>
  );
}

function Wizard({ setup }: { setup: CentreSetup }) {
  const { t } = useTranslation();
  const toast = useToast();
  const wide = useBreakpoint() !== 'phone';
  const [index, setIndex] = useState(() => firstOpenStep(setup));
  const [busy, setBusy] = useState(false);
  const saveRef = useRef<(() => Promise<boolean>) | null>(null);
  const step = STEP_KEYS[index] ?? 'done';
  // null when the centre is not on the trial: no trial line then.
  const daysLeft = showsTrial(setup) ? trialDaysLeft(setup.trialEndsAt) : null;

  const goTo = (next: number) => setIndex(Math.max(0, Math.min(LAST, next)));
  const saveAndContinue = async () => {
    setBusy(true);
    try {
      const ok = saveRef.current ? await saveRef.current() : true;
      if (ok) goTo(index + 1);
    } catch (error) {
      toast.show(t(toAppError(error).messageKey), 'error');
    } finally {
      setBusy(false);
    }
  };

  const nav = {
    index,
    busy,
    onBack: () => goTo(index - 1),
    onSkip: () => goTo(index + 1),
    onSave: () => void saveAndContinue(),
  };
  const body = (
    <StepSaveProvider saveRef={saveRef}>
      <StepBody key={step} step={step} setup={setup} />
    </StepSaveProvider>
  );
  const title = t(`onboarding.steps.${step}`);
  const stepNo = t('onboarding.stepOf', { n: index + 1, total: STEP_KEYS.length });

  if (wide) {
    return (
      <View className="flex-1 flex-row bg-base">
        <Sidebar setup={setup} index={index} onPick={goTo} daysLeft={daysLeft} />
        <ScrollView className="flex-1" contentContainerClassName="items-center px-8 pb-10 pt-6">
          <View className="w-full max-w-wizard gap-5">
            <ProgressBar value={(index + 1) / STEP_KEYS.length} label={stepNo} />
            <View>
              <Text variant="caption" tone="muted">
                {stepNo}
              </Text>
              <Text
                variant="display"
                accessibilityRole="header"
                className="mt-0.5 font-bold tracking-display"
              >
                {title}
              </Text>
            </View>
            <View className="gap-4 rounded-card border border-default bg-surface p-6">{body}</View>
            {index < LAST ? <WideNav {...nav} /> : null}
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <PhoneFrame title={title} stepNo={stepNo} daysLeft={daysLeft} index={index} nav={nav}>
      {body}
    </PhoneFrame>
  );
}

interface NavProps {
  index: number;
  busy: boolean;
  onBack: () => void;
  onSkip: () => void;
  onSave: () => void;
}

const canSkip = (index: number) => index > 1 && index < LAST;

function WideNav({ index, busy, onBack, onSkip, onSave }: NavProps) {
  const { t } = useTranslation();
  return (
    <View className="flex-row items-center gap-2.5">
      {index > 0 ? (
        <Button label={t('onboarding.back')} icon={ArrowLeft} variant="outline" onPress={onBack} />
      ) : null}
      <View className="flex-1" />
      {canSkip(index) ? (
        <Button label={t('onboarding.skipForNow')} variant="ghost" onPress={onSkip} />
      ) : null}
      <Button
        label={t('onboarding.saveContinue')}
        iconRight={ArrowRight}
        loading={busy}
        onPress={onSave}
      />
    </View>
  );
}

function PhoneFrame({
  title,
  stepNo,
  daysLeft,
  index,
  nav,
  children,
}: {
  title: string;
  stepNo: string;
  daysLeft: number | null;
  index: number;
  nav: NavProps;
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-base">
      <View
        style={{ paddingTop: insets.top }}
        className="flex-row items-center gap-2.5 px-4 pb-2 pt-3.5"
      >
        <View className="min-w-0 flex-1">
          <Text variant="small" tone="muted" className="font-medium">
            {stepNo}
          </Text>
          <Text variant="title" accessibilityRole="header" className="font-bold tracking-tight">
            {title}
          </Text>
        </View>
        {daysLeft === null ? null : (
          <Text variant="caption" tone="muted" className="text-right">
            {t('onboarding.trialLeft', { count: daysLeft })}
          </Text>
        )}
      </View>
      <View className="px-4 pb-2">
        <ProgressBar value={(index + 1) / STEP_KEYS.length} label={stepNo} />
      </View>
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-3.5 px-4 pb-7 pt-2"
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {index < LAST ? (
        <View
          style={{ paddingBottom: insets.bottom + 18 }}
          className="flex-row gap-2.5 border-t border-default bg-surface px-4 pt-3"
        >
          {index > 0 ? (
            <IconButton
              icon={ArrowLeft}
              bordered
              accessibilityLabel={t('onboarding.back')}
              onPress={nav.onBack}
            />
          ) : null}
          {canSkip(index) ? (
            <Button label={t('onboarding.skip')} variant="ghost" onPress={nav.onSkip} />
          ) : null}
          <View className="flex-1">
            <Button
              label={t('onboarding.saveContinue')}
              fullWidth
              loading={nav.busy}
              onPress={nav.onSave}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Sidebar({
  setup,
  index,
  onPick,
  daysLeft,
}: {
  setup: CentreSetup;
  index: number;
  onPick: (i: number) => void;
  daysLeft: number | null;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View className="w-wizard gap-1 border-r border-default px-3.5 py-5">
      <View className="flex-row items-center gap-2.5 px-1.5 pb-3.5">
        <View aria-hidden className="h-10 w-10 items-center justify-center rounded-lg bg-ink">
          <GraduationCap size={20} color={colors['--accent-primary']} strokeWidth={2} />
        </View>
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="font-bold text-body-tight">
            {setup.name}
          </Text>
          <Text variant="caption" tone="muted">
            {t('onboarding.settingUp')}
          </Text>
        </View>
      </View>
      <Text
        tone="muted"
        className="px-3 pb-1 pt-3.5 font-bold text-micro uppercase tracking-eyebrow"
      >
        {t('onboarding.stepsGroup')}
      </Text>
      {STEP_KEYS.map((key, i) => {
        const on = i === index;
        const saved = key !== 'done' && setup.savedSteps.includes(key);
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            aria-current={on ? 'step' : undefined}
            onPress={() => onPick(i)}
            className={cn(
              'h-11 flex-row items-center gap-3 rounded-lg px-3',
              on ? 'bg-accent' : 'hover:bg-subtle',
            )}
          >
            <View className="h-8 w-8 items-center justify-center rounded-full bg-accent-soft">
              {saved && !on ? (
                <Icon icon={Check} size={16} tone="success" />
              ) : (
                <Text className="font-bold text-caption">{String(i + 1)}</Text>
              )}
            </View>
            <Text tone={on ? 'onAccent' : 'secondary'} className="flex-1 font-semibold text-label">
              {t(`onboarding.steps.${key}`)}
            </Text>
          </Pressable>
        );
      })}
      {daysLeft === null ? null : (
        <View className="mt-auto gap-1 rounded-card bg-accent-soft p-3">
          <Text className="font-bold text-label">
            {t('onboarding.trialCard', { count: daysLeft })}
          </Text>
          {setup.trialEndsAt ? (
            <Text variant="caption" tone="secondary">
              {t('onboarding.trialEnds', {
                date: `${formatDayShort(istDate(setup.trialEndsAt))} ${istDate(setup.trialEndsAt).slice(0, 4)}`,
              })}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}
