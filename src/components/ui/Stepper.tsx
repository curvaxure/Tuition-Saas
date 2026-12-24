import { Check } from 'lucide-react-native';
import { View } from 'react-native';

import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';

import { Icon } from './Icon';
import { Text } from './Text';

export interface StepperProps {
  steps: readonly string[];
  /** Index of the current step. */
  current: number;
  /** "Step 2 of 4" in the user's language. */
  progressLabel: string;
}

/**
 * Wizard steps (ui-context.md "Forms"). Wide screens: every step in a row,
 * done ones ticked. Phone: "Step 2 of 4" and the current step's name over
 * a bar of segments, so long names never squeeze.
 */
export function Stepper({ steps, current, progressLabel }: StepperProps) {
  const phone = useBreakpoint() === 'phone';
  const name = steps[current] ?? '';

  if (phone) {
    return (
      <View
        className="gap-2"
        accessibilityRole="progressbar"
        accessibilityLabel={`${progressLabel}: ${name}`}
        accessibilityValue={{ min: 1, max: steps.length, now: current + 1 }}
      >
        <View className="flex-row items-baseline gap-2">
          <Text variant="small" tone="secondary">
            {progressLabel}
          </Text>
          <Text variant="bodyStrong" className="shrink">
            {name}
          </Text>
        </View>
        <View className="flex-row gap-1">
          {steps.map((step, index) => (
            <View
              key={step}
              className={cn(
                'h-1 flex-1 rounded-full',
                index <= current ? 'bg-accent' : 'bg-subtle',
              )}
            />
          ))}
        </View>
      </View>
    );
  }

  return (
    <View
      className="flex-row flex-wrap items-center gap-3"
      accessibilityRole="progressbar"
      accessibilityLabel={`${progressLabel}: ${name}`}
      accessibilityValue={{ min: 1, max: steps.length, now: current + 1 }}
    >
      {steps.map((step, index) => {
        const done = index < current;
        const here = index === current;
        return (
          <View key={step} className="flex-row items-center gap-2">
            <View
              className={cn(
                'h-8 w-8 items-center justify-center rounded-full border-2',
                here || done ? 'border-strong bg-accent' : 'border-default bg-surface',
              )}
            >
              {done ? (
                <Icon icon={Check} size={16} tone="onAccent" />
              ) : (
                <Text
                  variant="small"
                  tone={here ? 'onAccent' : 'secondary'}
                  className="font-semibold"
                >
                  {index + 1}
                </Text>
              )}
            </View>
            <Text variant={here ? 'bodyStrong' : 'body'} tone={here ? 'primary' : 'secondary'}>
              {step}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
