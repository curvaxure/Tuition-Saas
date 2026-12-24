import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { IconButton } from './IconButton';
import { TextField, type TextFieldProps } from './TextField';

export type PasswordFieldProps = Omit<TextFieldProps, 'right' | 'secureTextEntry'>;

export function PasswordField(props: PasswordFieldProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="password"
      secureTextEntry={!visible}
      right={
        <IconButton
          icon={visible ? EyeOff : Eye}
          tone="muted"
          accessibilityLabel={visible ? t('common.hidePassword') : t('common.showPassword')}
          onPress={() => setVisible((v) => !v)}
        />
      }
      {...props}
    />
  );
}
