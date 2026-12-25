import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';

/**
 * Admission progress. Phones (canvas A-Admit): five 6 px bars (ink up to
 * the current step), then the step's name and "Step 2 of 5". Wide
 * (W-A-Admit): the bars with each step's number and name under them.
 */
export function AdmitProgress({ steps, current }: { steps: readonly string[]; current: number }) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const progress = t('accounts.admit.progress', { current: current + 1, total: steps.length });
  const name = steps[current] ?? '';
  const bar = (index: number) => (
    <View className={cn('h-1.5 rounded-full', index <= current ? 'bg-ink' : 'bg-line')} />
  );
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`${progress}: ${name}`}
      accessibilityValue={{ min: 1, max: steps.length, now: current + 1 }}
      className="gap-2.5"
    >
      <View className="flex-row gap-1.5">
        {steps.map((step, index) => (
          <View key={step} className="min-w-0 flex-1 gap-1.5">
            {bar(index)}
            {wide ? (
              <Text
                variant="caption"
                tone={index === current ? 'primary' : 'muted'}
                numberOfLines={1}
                className={index === current ? 'font-bold' : undefined}
              >
                {`${index + 1}. ${step}`}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
      {wide ? null : (
        <View className="flex-row items-center justify-between gap-2">
          <Text variant="heading" className="shrink">
            {name}
          </Text>
          <Text variant="caption" tone="muted">
            {progress}
          </Text>
        </View>
      )}
    </View>
  );
}

/** The step's fields: loose on phones, in a titled card on wide screens (W-A-Admit). */
export function StepBody({ title, children }: { title: string; children: ReactNode }) {
  const wide = useBreakpoint() !== 'phone';
  if (!wide) return <View className="gap-3.5">{children}</View>;
  return (
    <Card className="gap-4">
      <Text accessibilityRole="header" variant="heading">
        {title}
      </Text>
      {children}
    </Card>
  );
}

/** Canvas .radio: 22 round, --line2 edge; picked: ink edge with an ink dot. */
export function RadioDot({ selected }: { selected: boolean }) {
  return (
    <View
      aria-hidden
      className={cn(
        'h-5.5 w-5.5 items-center justify-center rounded-full border-2',
        selected ? 'border-ink' : 'border-strong',
      )}
    >
      {selected ? <View className="h-2.5 w-2.5 rounded-full bg-ink" /> : null}
    </View>
  );
}
