import { Search, X } from 'lucide-react-native';
import { TextInput, View } from 'react-native';

import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';

import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { TextField, type TextFieldProps } from './TextField';

export interface SearchFieldProps extends Omit<TextFieldProps, 'right' | 'onChangeText'> {
  value: string;
  onChangeText: (text: string) => void;
  clearLabel: string;
  /**
   * search (default): the canvas .search box, a 46 px warm-grey pill with a
   * magnifier and no visible label (the label is read out and is the
   * placeholder when none is given). field: a labelled TextField.
   */
  variant?: 'search' | 'field';
}

/** A search box with a clear button once something is typed. */
export function SearchField({
  value,
  onChangeText,
  clearLabel,
  variant = 'search',
  ...rest
}: SearchFieldProps) {
  const { colors } = useTheme();
  const clear = value ? (
    <IconButton icon={X} accessibilityLabel={clearLabel} onPress={() => onChangeText('')} />
  ) : null;

  if (variant === 'field') {
    return (
      <TextField
        value={value}
        onChangeText={onChangeText}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        accessibilityRole="search"
        right={clear}
        {...rest}
      />
    );
  }

  const {
    label,
    hint,
    placeholder,
    className,
    disabled,
    error: _error,
    left: _left,
    ...input
  } = rest;
  return (
    <View
      className={cn(
        // Canvas .search: 46 high, radius 14, --subtle fill, 14 side padding, 8 gap.
        'min-h-12 flex-row items-center gap-2 rounded-xl bg-subtle pl-3.5',
        value ? 'pr-0' : 'pr-3.5',
        disabled && 'opacity-50',
        className,
      )}
    >
      <Icon icon={Search} size={20} tone="muted" />
      <TextInput
        accessibilityRole="search"
        accessibilityLabel={label}
        accessibilityHint={hint}
        aria-disabled={disabled}
        editable={!disabled}
        placeholder={placeholder ?? label}
        placeholderTextColor={colors['--text-muted']}
        value={value}
        onChangeText={onChangeText}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        className="flex-1 py-3 font-sans text-body text-primary web:outline-none"
        {...input}
      />
      {clear}
    </View>
  );
}
