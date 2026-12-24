import { Search, X } from 'lucide-react-native';
import { Pressable, TextInput, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';

/** The canvas search pill: icon, borderless input, clear button once typed. */
export function ChatSearch({
  value,
  onChangeText,
  placeholder,
  clearLabel,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  clearLabel: string;
}) {
  const { colors } = useTheme();
  return (
    <View className="h-12 flex-row items-center gap-2 rounded-xl bg-subtle px-3.5">
      <Icon icon={Search} size={16} tone="muted" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors['--text-muted']}
        accessibilityLabel={placeholder}
        accessibilityRole="search"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        className="flex-1 font-sans text-body text-primary outline-none"
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={clearLabel}
          onPress={() => onChangeText('')}
          className="h-12 w-12 items-center justify-center"
        >
          <Icon icon={X} size={16} tone="muted" />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Filter chip (canvas `.fchip`): ink when on, outlined when off. */
export function FilterChip({
  label,
  on,
  onPress,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      aria-selected={on}
      onPress={onPress}
      className={cn(
        'h-9 items-center justify-center rounded-full border px-3.5',
        on ? 'border-ink bg-ink' : 'border-strong bg-surface',
      )}
    >
      <Text variant="small" className={cn('font-semibold', on ? 'text-inverse' : 'text-secondary')}>
        {label}
      </Text>
    </Pressable>
  );
}
