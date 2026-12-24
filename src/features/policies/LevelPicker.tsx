import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { LEVELS, type Level } from '@/lib/staffLevels';

/**
 * None / View / Edit / Full as one segmented control (canvas `.seg`: a
 * subtle track, the chosen part white with the ink label).
 */
export const LevelPicker = memo(function LevelPicker({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: Level;
  onChange: (value: Level) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="flex-row gap-1 rounded-xl bg-subtle p-1"
    >
      {LEVELS.map((level) => {
        const selected = level === value;
        return (
          <Pressable
            key={level}
            accessibilityRole="radio"
            aria-checked={selected}
            aria-disabled={disabled}
            disabled={disabled}
            onPress={() => onChange(level)}
            className={cn(
              'min-h-12 flex-1 items-center justify-center rounded-lg px-1.5',
              selected ? 'bg-surface' : 'hover:bg-surface active:bg-surface',
            )}
          >
            <Text
              variant="small"
              tone={selected ? 'primary' : 'muted'}
              className="font-semibold"
              numberOfLines={1}
            >
              {t(`policies.levels.${level}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});
