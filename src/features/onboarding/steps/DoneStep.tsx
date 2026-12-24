// Wizard last screen (canvas Onboard st7): what was set up, then the
// dashboard. Steps that were skipped say so.
import { router } from 'expo-router';
import { Check, Minus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Icon, Text, useToast } from '@/components/ui';
import { toAppError } from '@/lib/errors';
import { finishOnboarding, type CentreSetup, type OnboardingStep } from '@/services/onboardingApi';
import { useTheme } from '@/theme/ThemeProvider';

import { trialDaysLeft } from '../progress';
import { useSaveStep } from '../queries';

const ROWS: { key: string; steps: OnboardingStep[] }[] = [
  { key: 'institute', steps: ['institute', 'brand'] },
  { key: 'branches', steps: ['branches'] },
  { key: 'academics', steps: ['academics'] },
  { key: 'batch', steps: ['batch'] },
  { key: 'staff', steps: ['staff'] },
  { key: 'students', steps: ['students'] },
];

export function DoneStep({ setup }: { setup: CentreSetup }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { colors } = useTheme();
  const finish = useSaveStep(finishOnboarding);
  const days = trialDaysLeft(setup.trialEndsAt);

  return (
    <View className="items-center gap-3">
      <View className="h-[72px] w-[72px] items-center justify-center rounded-sheet bg-success-soft">
        <Check size={32} color={colors['--state-success']} strokeWidth={2} />
      </View>
      <Text
        accessibilityRole="header"
        className="text-center font-bold text-display tracking-display"
      >
        {t('onboarding.done.title')}
      </Text>
      <Text tone="muted" className="text-center text-[15px] leading-[22px]">
        {t('onboarding.done.lead', { count: days })}
      </Text>
      <View className="w-full overflow-hidden rounded-card border border-default bg-surface">
        {ROWS.map((row, i) => {
          const done = row.steps.some((s) => setup.savedSteps.includes(s));
          return (
            <View
              key={row.key}
              className={
                i > 0
                  ? 'min-h-14 flex-row items-center gap-3 border-t border-default px-4 py-3'
                  : 'min-h-14 flex-row items-center gap-3 px-4 py-3'
              }
            >
              <Icon icon={done ? Check : Minus} size={16} tone={done ? 'success' : 'muted'} />
              <Text className="flex-1">
                {t(`onboarding.done.${row.key}` as 'onboarding.done.institute')}
              </Text>
              {done ? null : (
                <Text variant="small" tone="muted">
                  {t('onboarding.done.skipped')}
                </Text>
              )}
            </View>
          );
        })}
      </View>
      <Button
        label={t('onboarding.done.dashboard')}
        size="lg"
        fullWidth
        loading={finish.isPending}
        onPress={() =>
          finish.mutate(undefined, {
            onSuccess: () => router.replace('/staff'),
            onError: (e) => toast.show(t(toAppError(e).messageKey), 'error'),
          })
        }
      />
    </View>
  );
}
