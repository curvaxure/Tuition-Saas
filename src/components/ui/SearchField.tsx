import { X } from 'lucide-react-native';

import { IconButton } from './IconButton';
import { TextField, type TextFieldProps } from './TextField';

export interface SearchFieldProps extends Omit<TextFieldProps, 'right' | 'onChangeText'> {
  value: string;
  onChangeText: (text: string) => void;
  clearLabel: string;
}

/** A labelled search box with a clear button once something is typed. */
export function SearchField({ value, onChangeText, clearLabel, ...rest }: SearchFieldProps) {
  return (
    <TextField
      value={value}
      onChangeText={onChangeText}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="search"
      accessibilityRole="search"
      right={
        value ? (
          <IconButton icon={X} accessibilityLabel={clearLabel} onPress={() => onChangeText('')} />
        ) : null
      }
      {...rest}
    />
  );
}
