import { CircleAlert, Lock, RotateCw } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

import { Button } from './Button';
import { IconTile } from './IconTile';
import { Text } from './Text';

export interface ErrorStateProps {
  /** notAllowed: permission error, no retry. */
  kind?: 'generic' | 'notAllowed';
  message?: string;
  /** A small line under the message (canvas: "The server didn't answer. Your data is safe."). */
  detail?: string;
  onRetry?: () => void;
  /** Shows the "Report a problem" link under the retry button. */
  onReport?: () => void;
  className?: string;
}

/**
 * Canvas X-States "Error": a 96 px red-tint tile, a 17 px headline, a small
 * muted line, the yellow "Try again" button and a "Report a problem" link.
 */
export function ErrorState({
  kind = 'generic',
  message,
  detail,
  onRetry,
  onReport,
  className,
}: ErrorStateProps) {
  const { t } = useTranslation();
  const notAllowed = kind === 'notAllowed';
  const text = message ?? (notAllowed ? t('errors.notAllowed') : t('errors.somethingWentWrong'));
  return (
    <View accessibilityRole="alert" className={cn('items-center gap-3.5 px-3 py-10', className)}>
      <IconTile icon={notAllowed ? Lock : CircleAlert} tone={notAllowed ? 'n' : 'r'} size="xl" />
      <View className="items-center gap-1.5">
        <Text variant="heading" className="text-center">
          {text}
        </Text>
        {detail ? (
          <Text variant="small" tone="muted" className="text-center">
            {detail}
          </Text>
        ) : null}
      </View>
      {!notAllowed && onRetry ? (
        <Button label={t('errors.tryAgain')} icon={RotateCw} align="center" onPress={onRetry} />
      ) : null}
      {onReport ? (
        <Pressable accessibilityRole="link" onPress={onReport} className="py-1">
          <Text variant="label" tone="accent">
            {t('shell.reportProblem')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
