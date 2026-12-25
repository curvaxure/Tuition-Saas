import { Delete } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { PIN_LENGTH } from '@/services/parentPin';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;

/** Four dots and a number pad (canvas style: yellow dots, 14-radius keys). */
export function PinPad({
  value,
  onChange,
  error = false,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: boolean;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View className="items-center gap-8">
      <View
        accessible
        accessibilityLabel={t('parent.pin.entered', { count: value.length, total: PIN_LENGTH })}
        className="flex-row gap-4"
      >
        {Array.from({ length: PIN_LENGTH }, (_, index) => (
          <View
            key={index}
            className={cn(
              'h-4 w-4 rounded-full border-2',
              error ? 'border-error' : 'border-ink',
              index < value.length && (error ? 'bg-error' : 'bg-ink'),
            )}
          />
        ))}
      </View>
      <View className="w-full max-w-form flex-row flex-wrap justify-center gap-3">
        {KEYS.map((key, index) =>
          key === '' ? (
            <View key={`blank-${index}`} className="h-14 w-24" />
          ) : (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={key === 'del' ? t('parent.pin.delete') : key}
              disabled={disabled || (key !== 'del' && value.length >= PIN_LENGTH)}
              onPress={() =>
                onChange(key === 'del' ? value.slice(0, -1) : `${value}${key}`.slice(0, PIN_LENGTH))
              }
              className="h-14 w-24 items-center justify-center rounded-xl bg-subtle hover:bg-accent-soft active:bg-accent"
            >
              {key === 'del' ? (
                <Icon icon={Delete} size={24} />
              ) : (
                <Text className="font-bold text-title">{key}</Text>
              )}
            </Pressable>
          ),
        )}
      </View>
    </View>
  );
}
