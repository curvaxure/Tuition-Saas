import { CircleAlert, Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { cn } from '@/lib/cn';

import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

export interface ErrorStateProps {
  /** notAllowed: permission error, no retry. */
  kind?: 'generic' | 'notAllowed';
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({ kind = 'generic', message, onRetry, className }: ErrorStateProps) {
  const { t } = useTranslation();
  const notAllowed = kind === 'notAllowed';
  const text = message ?? (notAllowed ? t('errors.notAllowed') : t('errors.somethingWentWrong'));
  return (
    <View accessibilityRole="alert" className={cn('items-center gap-3 px-4 py-8', className)}>
      <Icon icon={notAllowed ? Lock : CircleAlert} size={24} tone="muted" />
      <Text className="text-center">{text}</Text>
      {!notAllowed && onRetry ? (
        <Button label={t('errors.tryAgain')} variant="secondary" align="center" onPress={onRetry} />
      ) : null}
    </View>
  );
}
